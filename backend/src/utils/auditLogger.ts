export const initializeAuditTable = async (pool) => {
    const isPostgres = pool.dialect === 'postgres';
    const createTableQuery = isPostgres
        ? `CREATE TABLE IF NOT EXISTS audit_logs (
            id SERIAL PRIMARY KEY,
            userId INT,
            userName VARCHAR(255),
            action VARCHAR(100) NOT NULL,
            description TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );`
        : `CREATE TABLE IF NOT EXISTS audit_logs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            userId INT,
            userName VARCHAR(255),
            action VARCHAR(100) NOT NULL,
            description TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );`;
    try {
        await pool.query(createTableQuery);
        console.log('Tabela audit_logs verificada/criada com sucesso.');
    } catch (err) {
        console.error('Erro ao inicializar a tabela audit_logs:', err);
    }
};

export const createAuditLog = async (pool, { userId, userName, action, description }) => {
    try {
        await pool.query(
            'INSERT INTO audit_logs (userId, userName, action, description) VALUES (?, ?, ?, ?)',
            [userId || null, userName || 'Sistema/Público', action, description]
        );
    } catch (err) {
        console.error('Erro ao salvar log de auditoria:', err);
    }
};

export const initializeUsersActiveColumn = async (pool) => {
    const isPostgres = pool.dialect === 'postgres';
    const query = isPostgres
        ? 'ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT TRUE;'
        : 'ALTER TABLE users ADD COLUMN active TINYINT(1) DEFAULT 1;';
    try {
        await pool.query(query);
        console.log('Coluna active verificada/adicionada com sucesso na tabela users.');
    } catch (err) {
        if (err.code !== 'ER_DUP_COLUMN_NAME' && !err.message.includes('already exists')) {
            console.error('Erro ao inicializar a coluna active na tabela users:', err);
        }
    }
};
