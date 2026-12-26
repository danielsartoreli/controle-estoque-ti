import express from 'express';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middlewares/authMiddleware.js';
import { createActivityLog } from '../utils/activityLogger.js';
import { formatName } from '../utils/formatters.js';
import { comodatoSchema, validate } from '../utils/validators.js';

const router = express.Router();

// Ensure columns exist in the comodatos table
let migrationCompleted = false;
const ensureSchema = async () => {
    if (migrationCompleted) return;
    let retries = 5;
    while (retries > 0 && !migrationCompleted) {
        try {
            const columns = await pool.getTableColumns('comodatos');
            const colsLower = columns.map(c => c.toLowerCase());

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
            migrationCompleted = true;
        } catch (err) {
            console.error(`Schema migration attempt ${6 - retries}:`, err.message);
            retries--;
            if (retries > 0) {
                await new Promise(resolve => setTimeout(resolve, 2000));
            }
        }
    }
};

ensureSchema();

router.get('/comodatos', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM comodatos ORDER BY id DESC');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: 'Erro interno no servidor.' }); }
});

router.post('/comodatos', authenticateToken, requireAdmin, validate(comodatoSchema), async (req, res) => {
    let { assetId, assetName, assetTag, employeeName, employeeDocument, date, status, employeeRg, employeeRole } = req.body;
    employeeName = formatName(employeeName);
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [result] = await connection.query(
            'INSERT INTO comodatos (assetId, assetName, assetTag, employeeName, employeeDocument, employeeRg, employeeRole, date, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [assetId, assetName, assetTag, employeeName, employeeDocument, employeeRg || null, employeeRole || null, date, status || 'active']
        );
        await connection.query('UPDATE assets SET status = \'EM_USO\', assignedUser = ? WHERE id = ?', [employeeName, assetId]);
        await createActivityLog(connection, { description: `Comodato para ${employeeName}`, target: assetName, assetId, type: 'assignment' });
        await connection.commit();
        res.json({ id: result.insertId });
    } catch (err) { await connection.rollback(); res.status(500).json({ error: 'Erro interno no servidor.' }); } 
    finally { connection.release(); }
});

router.put('/comodatos/:id', authenticateToken, requireAdmin, async (req, res) => {
    const { id } = req.params;
    const { fileUrl } = req.body;
    
    try {
        await pool.query('UPDATE comodatos SET fileUrl = ? WHERE id = ?', [fileUrl || null, id]);
        res.json({ message: 'Termo de comodato atualizado com sucesso.' });
    } catch (err) {
        console.error('Erro ao atualizar termo de comodato:', err);
        res.status(500).json({ error: 'Erro interno no servidor ao atualizar o termo de comodato.' });
    }
});

export default router;