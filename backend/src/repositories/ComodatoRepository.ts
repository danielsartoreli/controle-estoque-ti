import pool from '../db.js';

export class ComodatoRepository {
    constructor() {
        this.ensureSchema();
    }

    private async ensureSchema() {
        try {
            const columns = await pool.getTableColumns('comodatos');
            const colsLower = columns.map((c: string) => c.toLowerCase());

            const migrations = [
                { name: 'employeerg', sql: 'ALTER TABLE comodatos ADD COLUMN employeeRg VARCHAR(100) NULL' },
                { name: 'employeerole', sql: 'ALTER TABLE comodatos ADD COLUMN employeeRole VARCHAR(100) NULL' },
                { name: 'fileurl', sql: 'ALTER TABLE comodatos ADD COLUMN fileUrl VARCHAR(500) NULL' }
            ];

            for (const migration of migrations) {
                if (!colsLower.includes(migration.name)) {
                    await pool.query(migration.sql);
                    console.log(`Added column: ${migration.name}`);
                }
            }
        } catch (err) {
            console.error(`Schema migration error in ComodatoRepository:`, err);
        }
    }

    async findAll() {
        const [rows] = await pool.query('SELECT * FROM comodatos ORDER BY id DESC');
        return rows;
    }

    async updateFileUrl(id: string, fileUrl: string | null) {
        await pool.query('UPDATE comodatos SET fileUrl = ? WHERE id = ?', [fileUrl, id]);
    }
}
