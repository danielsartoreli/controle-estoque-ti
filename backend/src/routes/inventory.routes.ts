import { logApiFailure } from '../middleware/apiErrors.js';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { Prisma, PrismaClient } from '@prisma/client';
import { processarNotasFiscais, corrigirValoresLote } from '../services/nfeImportService.js';
import { executarTrocaEquipamento, SwapValidationError } from '../services/swapService.js';
import { requirePermission } from '../middleware/auth.js';

const router = Router();
const prisma = new PrismaClient();

const bulkImportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Limite de importações em lote atingido. Aguarde alguns minutos.' }
});

const pickItemFields = (raw: Record<string, any> = {}) => {
  const allowedKeys = [
    'equipamento', 'categoria', 'modelo', 'ns', 'status',
    'destinatario', 'dataSaida', 'dataCadastro', 'imei', 'observacoes',
    'departamento', 'valorCompra', 'garantia', 'nfe', 'dataCompra', 'ip', 'filial'
  ] as const;

  const data: Record<string, any> = {};
  for (const key of allowedKeys) {
    if (raw[key] !== undefined) {
      data[key] = raw[key];
    }
  }
  return data;
};

router.get('/', async (_req, res) => {
  try {
    const items = await prisma.item.findMany();
    res.json(items);
  } catch (error) {
    logApiFailure(res, 'Erro ao listar inventário');
    res.status(500).json({ success: false, message: 'Erro ao carregar inventário.' });
  }
});

router.post('/import-nfe', requirePermission('gerenciar'), bulkImportLimiter, async (req, res) => {
  try {
    const payload = req.body;
    if (!payload || !Array.isArray(payload.notas_fiscais) || payload.notas_fiscais.length > 100) {
      return res.status(400).json({ success: false, message: 'JSON de notas fiscais inválido ou excede o limite de 100 notas.' });
    }
    const resultado = await processarNotasFiscais(prisma, payload);
    res.json({ success: true, resultado });
  } catch (error) {
    logApiFailure(res, 'Erro ao processar notas fiscais');
    res.status(500).json({ success: false, message: 'Erro ao processar notas fiscais.' });
  }
});

router.post('/fix-batch-prices', requirePermission('gerenciar'), bulkImportLimiter, async (_req, res) => {
  try {
    const resultado = await corrigirValoresLote(prisma);
    res.json({ success: true, resultado });
  } catch (error) {
    logApiFailure(res, 'Erro ao corrigir valores de lote');
    res.status(500).json({ success: false, message: 'Erro ao corrigir valores de lote.' });
  }
});

router.post('/swap', requirePermission('gerenciar'), async (req, res) => {
  try {
    const { currentItemId, newItemId, motivo, dataTroca } = req.body || {};
    if (!currentItemId || !newItemId) {
      return res.status(400).json({ success: false, message: 'Informe os ativos envolvidos na troca.' });
    }
    const result = await executarTrocaEquipamento(prisma, {
      currentItemId: String(currentItemId),
      newItemId: String(newItemId),
      motivo: motivo ? String(motivo).slice(0, 500) : undefined,
      dataTroca: dataTroca ? String(dataTroca).slice(0, 40) : undefined
    });
    res.json({ success: true, result });
  } catch (error) {
    if (error instanceof SwapValidationError) {
      return res.status(400).json({ success: false, message: 'Não foi possível concluir a troca de equipamento.' });
    }
    logApiFailure(res, 'Erro na troca de equipamento');
    res.status(500).json({ success: false, message: 'Não foi possível concluir a troca de equipamento.' });
  }
});

router.get('/manutencoes/stats', async (_req, res) => {
  try {
    const manutencoes = await prisma.manutencao.findMany({
      where: { custo: { not: null } }
    });
    const totalCusto = manutencoes.reduce((sum, m) => sum + (m.custo || 0), 0);
    res.json({ success: true, totalCusto, totalRegistros: manutencoes.length });
  } catch (error) {
    logApiFailure(res, 'Erro ao calcular estatísticas de manutenção');
    res.status(500).json({ success: false, message: 'Erro ao carregar estatísticas de manutenção.' });
  }
});

router.post('/', requirePermission('registrar'), async (req, res) => {
  try {
    const data = pickItemFields(req.body);
    if (!data.equipamento || !data.categoria) {
      return res.status(400).json({ success: false, message: 'Equipamento e categoria são obrigatórios.' });
    }
    const item = await prisma.item.create({
      data: {
        equipamento: String(data.equipamento),
        categoria: String(data.categoria),
        modelo: String(data.modelo || ''),
        ns: String(data.ns || ''),
        dataCadastro: String(data.dataCadastro || new Date().toLocaleDateString('pt-BR')),
        ...data
      }
    });
    res.status(201).json({ success: true, item });
  } catch (error) {
    logApiFailure(res, 'Erro ao criar item');
    res.status(500).json({ success: false, message: 'Erro ao cadastrar ativo.' });
  }
});

router.post('/bulk', requirePermission('gerenciar'), bulkImportLimiter, async (req, res) => {
  try {
    const items = req.body?.items;
    if (!items || !Array.isArray(items) || items.length === 0 || items.length > 500) {
      return res.status(400).json({ success: false, message: 'Informe entre 1 e 500 itens por lote.' });
    }
    const created = await prisma.$transaction(
      items.map((item) => {
        const clean = pickItemFields(item);
        return prisma.item.create({
          data: {
            equipamento: String(clean.equipamento || 'Equipamento'),
            categoria: String(clean.categoria || 'Periféricos'),
            modelo: String(clean.modelo || ''),
            ns: String(clean.ns || ''),
            dataCadastro: String(clean.dataCadastro || new Date().toLocaleDateString('pt-BR')),
            ...clean
          }
        });
      })
    );
    res.status(201).json({ success: true, count: created.length });
  } catch (error) {
    logApiFailure(res, 'Erro na importação em massa');
    res.status(500).json({ success: false, message: 'Erro ao importar itens.' });
  }
});

router.post('/checkout/bulk', requirePermission('registrar'), async (req, res) => {
  const { itemIds, destinatario, departamento, observacao, dataSaida } = req.body || {};
  const ids = Array.isArray(itemIds)
    ? [...new Set(itemIds.map((id) => String(id).trim()).filter(Boolean))]
    : [];

  if (ids.length === 0 || ids.length > 200 || !String(destinatario || '').trim()) {
    return res.status(400).json({
      success: false,
      message: 'Selecione entre 1 e 200 ativos e informe o destinatário.'
    });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const items = await tx.item.findMany({ where: { id: { in: ids } } });
      const missingIds = ids.filter((id) => !items.some((item) => item.id === id));

      if (missingIds.length > 0) {
        return { status: 404, message: 'Um ou mais ativos selecionados não foram encontrados.' };
      }

      const unavailableItems = items.filter((item) => item.status !== 'ESTOQUE');
      if (unavailableItems.length > 0) {
        return {
          status: 409,
          message: `${unavailableItems.length} ativo(s) não está(ão) mais disponível(is) em estoque.`
        };
      }

      const departureDate = dataSaida ? String(dataSaida).slice(0, 40) : new Date().toLocaleDateString('pt-BR');
      const destination = String(departamento || '').trim().slice(0, 200) || 'Não informado';
      const responsible = String(destinatario).trim().slice(0, 200);

      await Promise.all(items.map((item) => tx.item.update({
        where: { id: item.id },
        data: {
          status: 'SAÍDA',
          destinatario: responsible,
          departamento: destination,
          dataSaida: departureDate
        }
      })));

      await tx.movimentacao.createMany({
        data: items.map((item) => ({
          itemId: item.id,
          destino: destination,
          responsavel: responsible,
          dataSaida: departureDate,
          status: 'ATIVO',
          notas: observacao ? String(observacao).slice(0, 2000) : null
        }))
      });

      return { status: 200, count: items.length };
    });

    if (result.status !== 200) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    res.json({ success: true, count: result.count });
  } catch (error) {
    logApiFailure(res, 'Erro ao registrar saída em lote');
    res.status(500).json({ success: false, message: 'Não foi possível registrar a saída em lote.' });
  }
});

router.put('/:id', requirePermission('registrar'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const { observacao, ...rest } = req.body || {};
    const itemData = pickItemFields(rest);
    const { status, destinatario, departamento, dataSaida } = itemData;

    const item = await prisma.$transaction(async (tx) => {
      const updatedItem = await tx.item.update({
        where: { id },
        data: itemData
      });

      if (status === 'SAÍDA' && destinatario) {
        await tx.movimentacao.create({
          data: {
            itemId: id,
            destino: departamento || 'Não informado',
            responsavel: destinatario,
            dataSaida: dataSaida || new Date().toLocaleDateString('pt-BR'),
            status: 'ATIVO',
            notas: observacao ? String(observacao).slice(0, 2000) : null
          }
        });
      }

      return updatedItem;
    });

    res.json({ success: true, item });
  } catch (error) {
    logApiFailure(res, 'Erro ao atualizar ativo');
    res.status(500).json({ success: false, message: 'Erro ao atualizar ativo.' });
  }
});

router.put('/:id/return', requirePermission('registrar'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const { dataRetorno } = req.body || {};

    const item = await prisma.item.update({
      where: { id },
      data: {
        status: 'ESTOQUE',
        destinatario: null,
        departamento: null,
        dataSaida: null
      }
    });

    const activeTransfer = await prisma.movimentacao.findFirst({
      where: { itemId: id, status: 'ATIVO' },
      orderBy: { createdAt: 'desc' }
    });

    if (activeTransfer) {
      await prisma.movimentacao.update({
        where: { id: activeTransfer.id },
        data: {
          status: 'FINALIZADO',
          dataRetorno: dataRetorno ? String(dataRetorno).slice(0, 40) : new Date().toLocaleDateString('pt-BR')
        }
      });
    }

    res.json({ success: true, item });
  } catch (error) {
    logApiFailure(res, 'Erro ao registrar devolução');
    res.status(500).json({ success: false, message: 'Erro ao registrar devolução.' });
  }
});

router.delete('/:id', requirePermission('gerenciar'), async (req, res) => {
  try {
    await prisma.item.delete({ where: { id: String(req.params.id) } });
    res.json({ success: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return res.status(404).json({ success: false, message: 'Ativo não encontrado.' });
    }
    logApiFailure(res, 'Erro ao excluir ativo');
    res.status(500).json({ success: false, message: 'Erro ao excluir ativo.' });
  }
});

router.post('/:id/manutencao', requirePermission('registrar'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const { fornecedor, defeito, dataEnvio, previsaoRetorno } = req.body || {};
    const parsedSendDate = new Date(dataEnvio);
    const parsedExpectedDate = previsaoRetorno ? new Date(previsaoRetorno) : null;

    if (!fornecedor || !defeito || Number.isNaN(parsedSendDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Fornecedor, defeito e data de envio válidos são obrigatórios.' });
    }
    if (parsedExpectedDate && Number.isNaN(parsedExpectedDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Previsão de retorno inválida.' });
    }

    const openManutencao = await prisma.manutencao.findFirst({
      where: { itemId: id, status: 'ABERTA' }
    });

    if (openManutencao) {
      return res.status(400).json({ success: false, message: 'Já existe uma manutenção em andamento para este equipamento.' });
    }

    const item = await prisma.item.findUnique({ where: { id } });
    if (!item) {
      return res.status(404).json({ success: false, message: 'Item não encontrado.' });
    }

    const manutencao = await prisma.manutencao.create({
      data: {
        itemId: id,
        fornecedor: String(fornecedor).slice(0, 200),
        defeito: String(defeito).slice(0, 1000),
        dataEnvio: parsedSendDate,
        previsaoRetorno: parsedExpectedDate,
        estadoOrigem: item.status,
        destinatarioOrigem: item.destinatario,
        departamentoOrigem: item.departamento,
        status: 'ABERTA'
      }
    });

    const updatedItem = await prisma.item.update({
      where: { id },
      data: {
        status: 'MANUTENÇÃO',
        destinatario: String(fornecedor).slice(0, 200),
        departamento: 'Assistência Técnica'
      }
    });

    res.json({ success: true, manutencao, item: updatedItem });
  } catch (error) {
    logApiFailure(res, 'Erro ao abrir manutenção');
    res.status(500).json({ success: false, message: 'Erro ao registrar envio para manutenção.' });
  }
});

router.put('/:id/manutencao/return', requirePermission('registrar'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const { dataRetorno, custo, resolvido } = req.body || {};
    const parsedReturnDate = new Date(dataRetorno);

    if (Number.isNaN(parsedReturnDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Data de retorno inválida.' });
    }

    const parsedCost = custo !== undefined && custo !== null && custo !== '' ? Number(custo) : null;
    if (parsedCost !== null && (!Number.isFinite(parsedCost) || parsedCost < 0)) {
      return res.status(400).json({ success: false, message: 'Custo de manutenção inválido.' });
    }

    const openManutencao = await prisma.manutencao.findFirst({
      where: { itemId: id, status: 'ABERTA' }
    });

    if (!openManutencao) {
      return res.status(404).json({ success: false, message: 'Não há manutenção aberta para este equipamento.' });
    }

    await prisma.manutencao.update({
      where: { id: openManutencao.id },
      data: {
        status: 'FINALIZADA',
        dataRetorno: parsedReturnDate,
        custo: parsedCost,
        resolvido: resolvido === true
      }
    });

    const updatedItem = await prisma.item.update({
      where: { id },
      data: {
        status: openManutencao.estadoOrigem,
        destinatario: openManutencao.destinatarioOrigem,
        departamento: openManutencao.departamentoOrigem
      }
    });

    res.json({ success: true, item: updatedItem });
  } catch (error) {
    logApiFailure(res, 'Erro ao finalizar manutenção');
    res.status(500).json({ success: false, message: 'Erro ao concluir manutenção.' });
  }
});

export default router;
