import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';
import { processarNotasFiscais } from '../src/services/nfeImportService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!process.env.DATABASE_URL) {
  const dbPath = path.resolve(__dirname, '../prisma/dev.db');
  process.env.DATABASE_URL = `file:${dbPath}`;
}

async function main() {
  const jsonPath = path.resolve(__dirname, '../data/notas_fiscais.json');
  if (!fs.existsSync(jsonPath)) {
    console.error(`❌ Arquivo de notas fiscais não encontrado em: ${jsonPath}`);
    process.exit(1);
  }

  console.log(`📦 Lendo notas fiscais de: ${jsonPath}`);
  const rawData = fs.readFileSync(jsonPath, 'utf-8');
  const payload = JSON.parse(rawData);

  const prisma = new PrismaClient();
  try {
    console.log(`🚀 Iniciando importação de ${payload.notas_fiscais?.length || 0} notas fiscais...`);
    const resultado = await processarNotasFiscais(prisma, payload);

    console.log('\n=========================================');
    console.log('🎉 IMPORTAÇÃO CONCLUÍDA COM SUCESSO!');
    console.log('=========================================');
    console.log(`📄 Total de Notas Fiscais processadas: ${resultado.totalNotas}`);
    console.log(`🔄 Itens com NS/dados existentes ATUALIZADOS: ${resultado.itensAtualizados}`);
    console.log(`✨ Novos Itens cadastrados no Estoque: ${resultado.itensCriados}`);
    console.log(
      `💰 Valor Total em Equipamentos registrado: R$ ${resultado.valorTotalImportado.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    );
    console.log('=========================================\n');
  } catch (error) {
    console.error('❌ Erro durante o processamento das notas fiscais:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
