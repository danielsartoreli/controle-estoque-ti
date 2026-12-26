const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  console.log("Iniciando migração de impressoras...");

  // Busca todos os itens que começam com IMP_ ou IM_
  const items = await prisma.item.findMany({
    where: {
      equipamento: {
        startsWith: 'IM'
      }
    }
  });

  let count = 0;

  for (const item of items) {
    // Only process if it really looks like a printer (starts with IMP_ or IM_ARA etc)
    if (!item.equipamento.startsWith('IMP_') && !item.equipamento.startsWith('IM_')) continue;

    const nomeAntigo = item.equipamento;
    let filial = 'Matriz';
    let setor = 'Geral';
    let novoEquipamento = 'Impressora';

    if (nomeAntigo.includes('_NORTE_') || nomeAntigo.includes('_NRT_')) {
      filial = 'Filial Norte';
      setor = nomeAntigo.split(/_(?:NORTE|NRT)_/)[1] || 'Geral';
    } else if (nomeAntigo.includes('_SUL_')) {
      filial = 'Filial Sul';
      setor = nomeAntigo.split('_SUL_')[1] || 'Geral';
    } else if (nomeAntigo.includes('_CD_')) {
      filial = 'Centro de Distribuição';
      setor = nomeAntigo.split('_CD_')[1] || 'Geral';
    } else if (nomeAntigo.includes('_LESTE_') || nomeAntigo.includes('_LST_')) {
      filial = 'Filial Leste';
      setor = nomeAntigo.split(/_(?:LESTE|LST)_/)[1] || 'Geral';
    } else if (nomeAntigo.includes('_OESTE_') || nomeAntigo.includes('_OST_')) {
      filial = 'Filial Oeste';
      setor = nomeAntigo.split(/_(?:OESTE|OST)_/)[1] || 'Geral';
    } else {
      // Demais prefixos vão para Matriz
      if (nomeAntigo.includes('_ADM_')) setor = 'Administrativo';
      else if (nomeAntigo.includes('_REPOSI')) setor = 'Reposição';
      else setor = nomeAntigo.split('_')[1] || 'Geral';
    }

    // Capitalize Setor
    setor = setor.charAt(0).toUpperCase() + setor.slice(1).toLowerCase().replace(/_/g, ' ');

    await prisma.item.update({
      where: { id: item.id },
      data: {
        equipamento: novoEquipamento,
        categoria: 'Impressoras', // Importante para o novo módulo
        filial: filial,
        departamento: setor
      }
    });

    count++;
  }

  console.log(`Migração concluída! ${count} impressoras atualizadas.`);
}

run()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
