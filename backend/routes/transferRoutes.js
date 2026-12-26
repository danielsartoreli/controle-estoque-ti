import express from 'express';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middlewares/authMiddleware.js';
import { formatName } from '../utils/formatters.js';
import { transferSchema, validate } from '../utils/validators.js';

const router = express.Router();

router.get('/transfers', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM transfers ORDER BY departureDate DESC');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: 'Erro interno no servidor.' }); }
});

router.post('/transfers', authenticateToken, requireAdmin, validate(transferSchema), async (req, res) => {
    const isBulk = Array.isArray(req.body.assets);
    const assetsToTransfer = isBulk ? req.body.assets : [{ assetId: req.body.assetId, assetName: req.body.assetName, assetTag: req.body.assetTag }];
    let { departureDate, destination, responsible, notes } = req.body;
    responsible = formatName(responsible);
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const insertIds = [];
        for (const item of assetsToTransfer) {
            const [result] = await connection.query('INSERT INTO transfers (assetId, assetName, assetTag, departureDate, destination, responsible, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [item.assetId, item.assetName, item.assetTag, departureDate, destination, responsible, 'ATIVO', notes]);
            insertIds.push(result.insertId);
            await connection.query('INSERT INTO activities (description, target, assetId, type) VALUES (?, ?, ?, ?)', [`Movimentação para ${destination}`, item.assetName, item.assetId, 'transfer']);
            await connection.query('UPDATE assets SET status = \'EM_USO\', assignedUser = ? WHERE id = ?', [responsible, item.assetId]);
        }
        await connection.commit();
        res.json({ success: true, ids: insertIds, id: insertIds[0] });
    } catch (err) { await connection.rollback(); res.status(500).json({ error: 'Erro interno no servidor.' }); } 
    finally { connection.release(); }
});

router.put('/transfers/:id/return', authenticateToken, requireAdmin, async (req, res) => {
    const { id } = req.params;
    const { returnDate } = req.body;
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [transfers] = await connection.query('SELECT assetId FROM transfers WHERE id = ?', [id]);
        if (transfers.length === 0) throw new Error('Transfer não encontrada');
        const assetId = transfers[0].assetId;
        await connection.query('UPDATE transfers SET returnDate = ?, status = \'CONCLUIDO\' WHERE id = ?', [returnDate, id]);
        const [assetData] = await connection.query('SELECT name FROM assets WHERE id = ?', [assetId]);
        if (assetData.length > 0) {
            await connection.query('INSERT INTO activities (description, target, assetId, type) VALUES (?, ?, ?, ?)', ['Retorno ao estoque', assetData[0].name, assetId, 'return']);
        }
        await connection.query('UPDATE assets SET status = \'ESTOQUE\', assignedUser = NULL WHERE id = ?', [assetId]);
        await connection.commit();
        res.json({ success: true });
    } catch (err) { await connection.rollback(); res.status(500).json({ error: 'Erro interno no servidor.' }); }
    finally { connection.release(); }
});

router.put('/transfers/:id', authenticateToken, requireAdmin, async (req, res) => {
    let { departureDate, destination, responsible, notes, status } = req.body;
    responsible = formatName(responsible);
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Get the current transfer to check its status and assetId
        const [transfers] = await connection.query('SELECT assetId, status FROM transfers WHERE id = ?', [req.params.id]);
        if (transfers.length === 0) {
            await connection.rollback();
            return res.status(404).json({ error: 'Movimentação não encontrada.' });
        }

        const assetId = transfers[0].assetId;
        const oldStatus = transfers[0].status;

        // 2. Update the transfer
        await connection.query(
            'UPDATE transfers SET departureDate = ?, destination = ?, responsible = ?, notes = ?, status = ? WHERE id = ?', 
            [departureDate, destination, responsible, notes, status, req.params.id]
        );

        // 3. Keep assets table in sync
        if (status === 'ATIVO') {
            await connection.query('UPDATE assets SET status = \'EM_USO\', assignedUser = ? WHERE id = ?', [responsible, assetId]);
        } else if (status === 'CONCLUIDO' && oldStatus === 'ATIVO') {
            await connection.query('UPDATE assets SET status = \'ESTOQUE\', assignedUser = NULL WHERE id = ?', [assetId]);
        }

        await connection.commit();
        res.json({ success: true });
    } catch (err) { 
        await connection.rollback(); 
        res.status(500).json({ error: 'Erro interno no servidor.' }); 
    } finally { 
        connection.release(); 
    }
});

router.delete('/transfers/:id', authenticateToken, requireAdmin, async (req, res) => {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [transfers] = await connection.query('SELECT assetId, status FROM transfers WHERE id = ?', [req.params.id]);
        if (transfers.length === 0) {
            await connection.rollback();
            return res.status(404).json({ error: 'Movimentacao nao encontrada.' });
        }

        await connection.query('DELETE FROM transfers WHERE id = ?', [req.params.id]);

        if (String(transfers[0].status).toUpperCase() === 'ATIVO') {
            await connection.query('UPDATE assets SET status = \'ESTOQUE\', assignedUser = NULL WHERE id = ?', [transfers[0].assetId]);
        }

        await connection.commit();
        res.json({ success: true });
    } catch (err) { await connection.rollback(); res.status(500).json({ error: 'Erro interno no servidor.' }); } 
    finally { connection.release(); }
});

router.get('/assets/:assetId/history', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM transfers WHERE assetId = ? ORDER BY departureDate DESC', [req.params.assetId]);
        res.json(rows);
    } catch (err) { res.status(500).json({ error: 'Erro interno no servidor.' }); }
});
export default router;
