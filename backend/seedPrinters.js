import pool from './db.js';

// Impressoras demonstrativas (IPs RFC 5737 e números de série fictícios para portfólio)
const printers = [
  { assetTag: '192.0.2.10', name: 'IMP_MATRIZ_VENDAS', serialNumber: 'SN-DEMO-PRT-001', category: 'Impressoras', status: 'EM_USO', department: 'Matriz' },
  { assetTag: '192.0.2.11', name: 'IMP_MATRIZ_RH', serialNumber: 'SN-DEMO-PRT-002', category: 'Impressoras', status: 'EM_USO', department: 'Matriz' },
  { assetTag: '192.0.2.12', name: 'IMP_MATRIZ_FINANCEIRO', serialNumber: 'SN-DEMO-PRT-003', category: 'Impressoras', status: 'EM_USO', department: 'Matriz' },
  { assetTag: '192.0.2.21', name: 'IMP_NORTE_EXPEDICAO', serialNumber: 'SN-DEMO-PRT-004', category: 'Impressoras', status: 'EM_USO', department: 'Filial Norte' },
  { assetTag: '192.0.2.31', name: 'IMP_SUL_RECEPCAO', serialNumber: 'SN-DEMO-PRT-005', category: 'Impressoras', status: 'EM_USO', department: 'Filial Sul' },
  { assetTag: '192.0.2.41', name: 'IMP_CD_LOGISTICA', serialNumber: 'SN-DEMO-PRT-006', category: 'Impressoras', status: 'EM_USO', department: 'Centro de Distribuição' },
];

const getUpsertSql = (dialect) => {
  if (dialect === 'mysql') {
    return `INSERT INTO assets (assetTag, name, serialNumber, category, status, observations, department) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        serialNumber = VALUES(serialNumber),
        category = VALUES(category),
        status = VALUES(status),
        observations = VALUES(observations),
        department = VALUES(department)`;
  }

  return `INSERT INTO assets (assetTag, name, serialNumber, category, status, observations, department)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (assetTag) DO UPDATE SET
      name = EXCLUDED.name,
      serialNumber = EXCLUDED.serialNumber,
      category = EXCLUDED.category,
      status = EXCLUDED.status,
      observations = EXCLUDED.observations,
      department = EXCLUDED.department`;
};

async function seedPrinters() {
  const sql = getUpsertSql(pool.dialect);

  const tasks = printers.map(printer => {
    const params = [
      printer.assetTag,
      printer.name,
      printer.serialNumber,
      printer.category,
      printer.status,
      printer.observations || 'Importado via script demonstrativo',
      printer.department
    ];
    return pool.query(sql, params);
  });

  await Promise.all(tasks);
  console.log(`Successfully upserted ${printers.length} demo printers.`);

  process.exit(0);
}

seedPrinters().catch((error) => {
  console.error('Error importing printers:', error);
  process.exit(1);
});
