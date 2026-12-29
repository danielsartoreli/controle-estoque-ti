import { apiErrorHandler, CorsOriginError, logApiFailure, requestIdMiddleware } from './middleware/apiErrors.js';
import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, maskApiKey, requireAdmin, requirePermission } from './middleware/auth.js';
import { sanitizeAiMessages, securityHeadersMiddleware } from './config/security.js';

import authRoutes from './routes/auth.routes.js';
import usersRoutes from './routes/users.routes.js';
import inventoryRoutes from './routes/inventory.routes.js';
import { corrigirValoresLote } from './services/nfeImportService.js';

export const app = express();
const prisma = new PrismaClient();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeadersMiddleware);
app.use(requestIdMiddleware);

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3001,http://localhost:5173,http://localhost:3004,http://localhost:8080')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new CorsOriginError());
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['X-Request-Id']
}));

// Rate limit global da API (proteção contra DoS e scraping)
const apiGlobalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Limite de requisições excedido. Tente novamente em instantes.' }
});

// Rate limit específico para chamadas externas de IA
const aiChatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: 'Muitas requisições ao assistente de IA. Aguarde um minuto.' } }
});

// Rate limit para operações em lote
const bulkWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Limite de operações em lote atingido. Aguarde alguns minutos.' }
});

app.use('/api', apiGlobalLimiter);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ limit: '2mb', extended: true }));

// Health check público mínimo (sem dados sensíveis)
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Rotas de Autenticação (com rate limit dedicado)
app.use('/api/auth', authRoutes);

// Rotas Protegidas
app.use('/api/users', authenticateToken, usersRoutes);
app.use('/api/inventory', authenticateToken, inventoryRoutes);

// --- SETTINGS ---
app.get('/api/settings', authenticateToken, async (_req, res) => {
  try {
    let settings = await prisma.settings.findUnique({ where: { id: 'global' } });
    if (!settings) {
      settings = await prisma.settings.create({ data: { id: 'global', apiKey: '' } });
    }
    const storedKey = settings.apiKey || '';
    res.json({
      hasApiKey: Boolean(storedKey),
      apiKeyMasked: maskApiKey(storedKey),
      aiModel: settings.aiModel || 'nvidia/nemotron-4-340b-instruct'
    });
  } catch (error) {
    logApiFailure(res, 'Erro ao buscar configurações');
    res.status(500).json({ success: false, message: 'Erro ao carregar configurações.' });
  }
});

app.post('/api/settings', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const rawKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
    const rawModel = typeof req.body?.aiModel === 'string' ? req.body.aiModel.trim() : '';
    const safeModel = rawModel && /^[a-zA-Z0-9_\-.:/]{1,120}$/.test(rawModel)
      ? rawModel
      : 'nvidia/nemotron-4-340b-instruct';

    const existing = await prisma.settings.findUnique({ where: { id: 'global' } });
    const nextKey = rawKey && !rawKey.includes('••••') ? rawKey : (existing?.apiKey || '');

    const settings = await prisma.settings.upsert({
      where: { id: 'global' },
      update: { apiKey: nextKey, aiModel: safeModel },
      create: { id: 'global', apiKey: nextKey, aiModel: safeModel }
    });
    res.json({
      success: true,
      hasApiKey: Boolean(settings.apiKey),
      apiKeyMasked: maskApiKey(settings.apiKey),
      aiModel: settings.aiModel
    });
  } catch (error) {
    logApiFailure(res, 'Erro ao salvar configurações');
    res.status(500).json({ success: false, message: 'Erro ao salvar configurações.' });
  }
});

// --- AI / CHAT PROXY ---
app.post('/api/ai/chat', authenticateToken, aiChatLimiter, async (req, res) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const { messages, key, model } = req.body || {};
    const sanitizedMessages = sanitizeAiMessages(messages);

    if (!sanitizedMessages) {
      return res.status(400).json({ error: { message: 'Formato de mensagens inválido.' } });
    }

    let apiKey = typeof key === 'string' && key.trim() && !key.includes('••••') ? key.trim() : '';
    if (!apiKey) {
      const settings = await prisma.settings.findUnique({ where: { id: 'global' } });
      apiKey = settings?.apiKey || process.env.NVIDIA_API_KEY || '';
    }

    if (!apiKey) {
      return res.status(400).json({ error: { message: 'API Key não configurada.' } });
    }

    const safeModel = typeof model === 'string' && /^[a-zA-Z0-9_\-.:/]{1,120}$/.test(model.trim())
      ? model.trim()
      : 'nvidia/nemotron-4-340b-instruct';

    const response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: safeModel,
        messages: sanitizedMessages
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      return res.status(response.status).json({ error: { message: 'Falha ao consultar o provedor de IA.' } });
    }

    const data = await response.json();
    res.json(data);
  } catch (error: any) {
    if (error?.name === 'AbortError') {
      return res.status(504).json({ error: { message: 'Tempo limite excedido ao consultar o provedor de IA.' } });
    }
    logApiFailure(res, 'Erro no proxy de IA');
    res.status(500).json({ error: { message: 'Erro interno ao processar requisição de IA.' } });
  } finally {
    clearTimeout(timeoutId);
  }
});

// --- TRANSFERS / MOVIMENTAÇÕES ---
app.get('/api/transfers', authenticateToken, async (_req, res) => {
  try {
    const transfers = await prisma.movimentacao.findMany({ include: { item: true } });
    res.json(transfers);
  } catch (error) {
    logApiFailure(res, 'Erro ao listar movimentações');
    res.status(500).json({ success: false, message: 'Erro ao carregar movimentações.' });
  }
});

app.post('/api/transfers', authenticateToken, requirePermission('registrar'), async (req, res) => {
  try {
    const { itemId, dataSaida, dataRetorno, destino, responsavel, status, notas } = req.body || {};
    if (!itemId || !destino || !responsavel) {
      return res.status(400).json({ success: false, message: 'itemId, destino e responsavel são obrigatórios.' });
    }
    const transfer = await prisma.movimentacao.create({
      data: {
        itemId: String(itemId),
        dataSaida: String(dataSaida || new Date().toLocaleDateString('pt-BR')),
        dataRetorno: dataRetorno ? String(dataRetorno) : null,
        destino: String(destino).slice(0, 200),
        responsavel: String(responsavel).slice(0, 200),
        status: String(status || 'ATIVO').slice(0, 40),
        notas: notas ? String(notas).slice(0, 2000) : null
      }
    });
    res.status(201).json({ success: true, transfer });
  } catch (error) {
    logApiFailure(res, 'Erro ao criar movimentação');
    res.status(500).json({ success: false, message: 'Erro ao registrar movimentação.' });
  }
});

app.put('/api/transfers/:id', authenticateToken, requirePermission('gerenciar'), async (req, res) => {
  try {
    const { destino, responsavel, dataSaida, notas } = req.body || {};
    const transfer = await prisma.movimentacao.update({
      where: { id: String(req.params.id) },
      data: {
        ...(destino !== undefined ? { destino: String(destino).slice(0, 200) } : {}),
        ...(responsavel !== undefined ? { responsavel: String(responsavel).slice(0, 200) } : {}),
        ...(dataSaida !== undefined ? { dataSaida: String(dataSaida).slice(0, 40) } : {}),
        ...(notas !== undefined ? { notas: notas ? String(notas).slice(0, 2000) : null } : {})
      }
    });

    if (transfer.status === 'ATIVO') {
      await prisma.item.update({
        where: { id: transfer.itemId },
        data: { destinatario: transfer.responsavel, departamento: transfer.destino, dataSaida: transfer.dataSaida }
      });
    }

    res.json({ success: true, transfer });
  } catch (error) {
    logApiFailure(res, 'Erro ao atualizar movimentação');
    res.status(500).json({ success: false, message: 'Erro ao atualizar movimentação.' });
  }
});

app.delete('/api/transfers/:id', authenticateToken, requirePermission('gerenciar'), async (req, res) => {
  try {
    const transfer = await prisma.movimentacao.findUnique({ where: { id: String(req.params.id) } });
    if (!transfer) return res.status(404).json({ success: false, message: 'Movimentação não encontrada.' });

    if (transfer.status === 'ATIVO') {
      await prisma.item.update({
        where: { id: transfer.itemId },
        data: { status: 'ESTOQUE', destinatario: null, departamento: null, dataSaida: null }
      });
    }

    await prisma.movimentacao.delete({ where: { id: String(req.params.id) } });
    res.json({ success: true });
  } catch (error) {
    logApiFailure(res, 'Erro ao remover movimentação');
    res.status(500).json({ success: false, message: 'Erro ao remover movimentação.' });
  }
});

app.post('/api/transfers/bulk', authenticateToken, requirePermission('gerenciar'), bulkWriteLimiter, async (req, res) => {
  try {
    const transfers = req.body?.transfers;
    if (!transfers || !Array.isArray(transfers) || transfers.length > 500) {
      return res.status(400).json({ success: false, message: 'Formato inválido ou limite de 500 movimentações excedido.' });
    }

    let createdCount = 0;

    for (const t of transfers) {
      if (!t?.itemLegacyId) continue;

      const item = await prisma.item.findUnique({ where: { legacyId: Number(t.itemLegacyId) } });
      if (!item) continue;

      await prisma.movimentacao.upsert({
        where: { legacyId: Number(t.legacyId) },
        update: {
          dataSaida: String(t.dataSaida || ''),
          dataRetorno: t.dataRetorno ? String(t.dataRetorno) : null,
          destino: String(t.destino || '').slice(0, 200),
          responsavel: String(t.responsavel || '').slice(0, 200),
          status: String(t.status || 'ATIVO').slice(0, 40),
          notas: t.notas ? String(t.notas).slice(0, 2000) : null,
        },
        create: {
          legacyId: Number(t.legacyId),
          itemId: item.id,
          dataSaida: String(t.dataSaida || ''),
          dataRetorno: t.dataRetorno ? String(t.dataRetorno) : null,
          destino: String(t.destino || '').slice(0, 200),
          responsavel: String(t.responsavel || '').slice(0, 200),
          status: String(t.status || 'ATIVO').slice(0, 40),
          notas: t.notas ? String(t.notas).slice(0, 2000) : null,
        }
      });
      createdCount++;

      if (t.status && String(t.status).trim().toUpperCase() === 'ATIVO') {
        await prisma.item.update({
          where: { id: item.id },
          data: {
            status: 'SAÍDA',
            destinatario: String(t.responsavel || t.destino || '').slice(0, 200),
            dataSaida: String(t.dataSaida || '')
          }
        });
      }
    }

    res.json({ success: true, count: createdCount });
  } catch (error) {
    logApiFailure(res, 'Erro bulk transfers');
    res.status(500).json({ success: false, message: 'Erro ao importar movimentações.' });
  }
});

// COLABORADORES
app.put('/api/colaboradores/update', authenticateToken, requirePermission('gerenciar'), async (req, res) => {
  try {
    const { nomeAntigo, nomeNovo, departamentoNovo, itemIds } = req.body || {};
    if (!nomeNovo || typeof nomeNovo !== 'string') {
      return res.status(400).json({ success: false, message: 'Informe o novo nome do colaborador.' });
    }
    const safeIds = Array.isArray(itemIds) ? itemIds.slice(0, 500).map(String) : [];

    await prisma.item.updateMany({
      where: safeIds.length > 0
        ? { id: { in: safeIds } }
        : { destinatario: String(nomeAntigo || ''), status: 'SAÍDA' },
      data: {
        destinatario: nomeNovo.trim().slice(0, 200),
        ...(departamentoNovo !== undefined ? { departamento: String(departamentoNovo).trim().slice(0, 200) } : {})
      }
    });

    await prisma.movimentacao.updateMany({
      where: safeIds.length > 0
        ? { itemId: { in: safeIds }, status: 'ATIVO' }
        : { responsavel: String(nomeAntigo || ''), status: 'ATIVO' },
      data: {
        responsavel: nomeNovo.trim().slice(0, 200),
        ...(departamentoNovo !== undefined ? { destino: String(departamentoNovo).trim().slice(0, 200) } : {})
      }
    });

    res.json({ success: true });
  } catch (error) {
    logApiFailure(res, 'Erro ao atualizar colaborador');
    res.status(500).json({ success: false, message: 'Erro ao atualizar dados do colaborador.' });
  }
});

// --- COMODATOS ---
app.get('/api/comodatos', authenticateToken, async (_req, res) => {
  try {
    const comodatos = await prisma.comodato.findMany({ include: { item: true } });
    res.json(comodatos);
  } catch (error) {
    logApiFailure(res, 'Erro ao listar comodatos');
    res.status(500).json({ success: false, message: 'Erro ao carregar comodatos.' });
  }
});

app.post('/api/comodatos', authenticateToken, requirePermission('registrar'), async (req, res) => {
  try {
    const { itemId, colaboradorNome, cpf, rg, cargo, data, status, arquivoUrl } = req.body || {};
    if (!itemId || !colaboradorNome || !data) {
      return res.status(400).json({ success: false, message: 'itemId, colaboradorNome e data são obrigatórios.' });
    }
    const comodato = await prisma.comodato.create({
      data: {
        itemId: String(itemId),
        colaboradorNome: String(colaboradorNome).slice(0, 200),
        cpf: cpf ? String(cpf).slice(0, 20) : null,
        rg: rg ? String(rg).slice(0, 30) : null,
        cargo: cargo ? String(cargo).slice(0, 120) : null,
        data: String(data).slice(0, 40),
        status: String(status || 'ATIVO').slice(0, 40),
        arquivoUrl: arquivoUrl ? String(arquivoUrl).slice(0, 500) : null
      }
    });
    res.status(201).json({ success: true, comodato });
  } catch (error) {
    logApiFailure(res, 'Erro ao criar comodato');
    res.status(500).json({ success: false, message: 'Erro ao registrar comodato.' });
  }
});

app.post('/api/migrate-printers', authenticateToken, requireAdmin, async (_req, res) => {
  res.status(400).json({ success: false, message: 'Rota de migração legada desativada.' });
});

// Respostas JSON também para rotas desconhecidas e falhas anteriores aos controladores.
app.use('/api', (_req, res) => {
  res.status(404).json({ success: false, message: 'Rota não encontrada.' });
});
app.use(apiErrorHandler);

const PORT = process.env.PORT || 3000;
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  app.listen(PORT, async () => {
    console.log(`🚀 Server ready at http://localhost:${PORT}`);
    try {
      const fixResult = await corrigirValoresLote(prisma);
      if (fixResult.totalCorrigidos > 0) {
        console.log(`✅ [Auto-Correção] ${fixResult.totalCorrigidos} ativos corrigidos de valores de lote para valores unitários reais.`);
      }
    } catch (err) {
      console.warn('Aviso na auto-correção de valores de lote.');
    }
  });
}
