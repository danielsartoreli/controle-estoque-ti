const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Dados demonstrativos fictícios (IPs RFC 5737 e N/S de exemplo)
const data = [
  { name: "Vendas", filial: "Matriz", ip: "192.0.2.10", ns: "SN-DEMO-PRT-001" },
  { name: "RH", filial: "Matriz", ip: "192.0.2.11", ns: "SN-DEMO-PRT-002" },
  { name: "Financeiro", filial: "Matriz", ip: "192.0.2.12", ns: "SN-DEMO-PRT-003" },
  { name: "Expedição", filial: "Filial Norte", ip: "192.0.2.21", ns: "SN-DEMO-PRT-004" },
  { name: "Recepção", filial: "Filial Sul", ip: "192.0.2.31", ns: "SN-DEMO-PRT-005" },
  { name: "Logística", filial: "Centro de Distribuição", ip: "192.0.2.41", ns: "SN-DEMO-PRT-006" }
];

async function main() {
  let updatedCount = 0;
  let notFoundCount = 0;

  for (const row of data) {
    if (!row.ns) continue;

    const items = await prisma.item.findMany({
      where: {
        ns: {
          equals: row.ns.trim()
        }
      }
    });

    if (items.length > 0) {
      for (const item of items) {
        const updateData = {};
        if (row.ip && row.ip.trim() !== "") updateData.ip = row.ip.trim();
        if (row.name && row.name.trim() !== "") updateData.departamento = row.name.trim();
        if (row.filial && row.filial.trim() !== "") updateData.filial = row.filial.trim();

        if (Object.keys(updateData).length > 0) {
          await prisma.item.update({
            where: { id: item.id },
            data: updateData
          });
          console.log(`Updated NS: ${row.ns} -> IP: ${row.ip}`);
          updatedCount++;
        }
      }
    } else {
      console.log(`Not found NS: ${row.ns}`);
      notFoundCount++;
    }
  }

  console.log(`\nFinished! Updated ${updatedCount} records. Not found: ${notFoundCount} serial numbers.`);
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
