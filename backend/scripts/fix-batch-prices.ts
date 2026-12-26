import { PrismaClient } from '@prisma/client';
import { corrigirValoresLote } from '../src/services/nfeImportService.js';

process.env.DATABASE_URL = process.env.DATABASE_URL || 'file:../prisma/dev.db';

const prisma = new PrismaClient();

async function main() {
  console.log('🔍 Iniciando verificação e saneamento de valores de lote para unitários...');
  const resultado = await corrigirValoresLote(prisma);

  console.log(`\n==========================================`);
  console.log(`RESULTADO DA CORREÇÃO DE VALORES DE LOTE:`);
  console.log(`Total de ativos corrigidos: ${resultado.totalCorrigidos}`);
  console.log(`==========================================\n`);

  if (resultado.itensModificados.length > 0) {
    console.log('Detalhes dos itens corrigidos:');
    for (const item of resultado.itensModificados) {
      console.log(`- [${item.id}] ${item.equipamento} (NS: ${item.ns || 'N/A'})`);
      console.log(`  De: R$ ${item.valorAnterior ?? 0} -> Para: R$ ${item.novoValor.toFixed(2)}`);
      console.log(`  Motivo: ${item.motivo}`);
      if (item.destinatario) {
        console.log(`  Colaborador / Destinatário: ${item.destinatario}`);
      }
    }
  } else {
    console.log('Nenhum item com valor de lote precisou de correção (todos os itens já estão corretos).');
  }
}

main()
  .catch((e) => {
    console.error('❌ Erro ao executar saneamento:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
