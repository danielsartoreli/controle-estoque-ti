import express from 'express';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middlewares/authMiddleware.js';
import { createActivityLog } from '../utils/activityLogger.js';
import { formatName } from '../utils/formatters.js';
import { createAuditLog } from '../utils/auditLogger.js';
import { assetSchema, validate } from '../utils/validators.js';

const router = express.Router();

router.get('/assets', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM assets');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: `Erro interno no servidor: ${err.message}` }); }
});

router.post('/assets', authenticateToken, requireAdmin, validate(assetSchema), async (req, res) => {
    let { assetTag, name, serialNumber, imei, category, model, observations, department, assignedUser, assignedEmail, status, imageUrl, purchasePrice, purchaseDate, depreciationMonths, warrantyExpiration, ram, storage, invoice_number, invoice_total, invoice_xml, invoice_file_url } = req.body;
    assetTag = assetTag === '' ? null : assetTag;
    assignedUser = formatName(assignedUser);
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();
        const [result] = await connection.query(
            'INSERT INTO assets (assetTag, name, serialNumber, imei, category, model, observations, department, assignedUser, assignedEmail, status, imageUrl, purchasePrice, purchaseDate, depreciationMonths, warrantyExpiration, ram, storage, invoice_number, invoice_total, invoice_xml, invoice_file_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [assetTag, name, serialNumber, imei, category, model, observations, department, assignedUser, assignedEmail, status, imageUrl, purchasePrice, purchaseDate, depreciationMonths, warrantyExpiration, ram, storage, invoice_number, invoice_total, invoice_xml, invoice_file_url]
        );
        await createActivityLog(connection, { description: status === 'ESTOQUE' ? 'Entrada em estoque' : 'Ativo cadastrado', target: name, assetId: result.insertId, type: 'addition' });
        
        await createAuditLog(connection, {
            userId: req.user?.id,
            userName: req.user?.name,
            action: 'ASSET_CREATE',
            description: `Administrador cadastrou o equipamento "${name}" (Patrimônio: ${assetTag || 'N/A'}, Categoria: ${category})`
        });

        await connection.commit();
        res.json({ id: result.insertId });
    } catch (err) {
        await connection.rollback();
        if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Já existe um equipamento cadastrado com este número de patrimônio (assetTag).' });
        res.status(500).json({ error: `Erro interno no servidor: ${err.message}` });
    } finally { connection.release(); }
});

router.put('/assets/:id', authenticateToken, requireAdmin, validate(assetSchema), async (req, res) => {
    const { id } = req.params;
    let { assetTag, name, serialNumber, imei, category, model, observations, department, assignedUser, assignedEmail, status, imageUrl, purchasePrice, purchaseDate, depreciationMonths, warrantyExpiration, ram, storage, invoice_number, invoice_total, invoice_xml, invoice_file_url } = req.body;
    assetTag = assetTag === '' ? null : assetTag;
    assignedUser = formatName(assignedUser);
    try {
        await pool.query(
            'UPDATE assets SET assetTag = ?, name = ?, serialNumber = ?, imei = ?, category = ?, model = ?, observations = ?, department = ?, assignedUser = ?, assignedEmail = ?, status = ?, imageUrl = ?, purchasePrice = ?, purchaseDate = ?, depreciationMonths = ?, warrantyExpiration = ?, ram = ?, storage = ?, invoice_number = ?, invoice_total = ?, invoice_xml = ?, invoice_file_url = ? WHERE id = ?',
            [assetTag, name, serialNumber, imei, category, model, observations, department, assignedUser, assignedEmail, status, imageUrl, purchasePrice, purchaseDate, depreciationMonths, warrantyExpiration, ram, storage, invoice_number, invoice_total, invoice_xml, invoice_file_url, id]
        );

        await createAuditLog(pool, {
            userId: req.user?.id,
            userName: req.user?.name,
            action: 'ASSET_UPDATE',
            description: `Administrador atualizou os dados do equipamento "${name}" (Patrimônio: ${assetTag || 'N/A'}, Categoria: ${category})`
        });

        res.json({ success: true });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Já existe um equipamento cadastrado com este número de patrimônio (assetTag).' });
        res.status(500).json({ error: `Erro interno no servidor: ${err.message}` });
    }
});

router.post('/assets/bulk', authenticateToken, requireAdmin, async (req, res) => {
    const { assets } = req.body;
    if (!Array.isArray(assets) || assets.length === 0) {
        return res.status(400).json({ error: 'Lista de ativos inválida ou vazia.' });
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const insertedIds = [];
        for (const asset of assets) {
            let { assetTag, name, serialNumber, imei, category, model, observations, department, assignedUser, assignedEmail, status, imageUrl, purchasePrice, purchaseDate, depreciationMonths, warrantyExpiration, ram, storage, invoice_number, invoice_total, invoice_xml, invoice_file_url } = asset;
            assetTag = assetTag === '' ? null : assetTag;
            assignedUser = formatName(assignedUser);

            const [result] = await connection.query(
                'INSERT INTO assets (assetTag, name, serialNumber, imei, category, model, observations, department, assignedUser, assignedEmail, status, imageUrl, purchasePrice, purchaseDate, depreciationMonths, warrantyExpiration, ram, storage, invoice_number, invoice_total, invoice_xml, invoice_file_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [assetTag, name, serialNumber, imei, category, model, observations, department, assignedUser, assignedEmail, status, imageUrl, purchasePrice, purchaseDate, depreciationMonths, warrantyExpiration, ram, storage, invoice_number, invoice_total, invoice_xml, invoice_file_url]
            );
            insertedIds.push(result.insertId);
            await createActivityLog(connection, { description: status === 'ESTOQUE' ? 'Entrada em estoque' : 'Ativo cadastrado', target: name, assetId: result.insertId, type: 'addition' });
        }
        await connection.commit();
        res.json({ success: true, ids: insertedIds });
    } catch (err) {
        await connection.rollback();
        if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Já existe um equipamento cadastrado com este número de patrimônio (assetTag) na lista.' });
        res.status(500).json({ error: `Erro interno no servidor: ${err.message}` });
    } finally { connection.release(); }
});

router.delete('/assets/bulk', authenticateToken, requireAdmin, async (req, res) => {
    const { ids } = req.body;
    try { await pool.query('DELETE FROM assets WHERE id IN (?)', [ids]); res.json({ success: true, count: ids.length }); }
    catch (err) { res.status(500).json({ error: `Erro interno no servidor: ${err.message}` }); }
});

router.delete('/assets/:id', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const [assetRows] = await pool.query('SELECT name, assetTag FROM assets WHERE id = ? LIMIT 1', [req.params.id]);
        const assetNameDeleted = assetRows.length > 0 ? assetRows[0].name : `ID ${req.params.id}`;
        const assetTagDeleted = assetRows.length > 0 ? assetRows[0].assetTag : '';

        await pool.query('DELETE FROM assets WHERE id = ?', [req.params.id]);

        await createAuditLog(pool, {
            userId: req.user?.id,
            userName: req.user?.name,
            action: 'ASSET_DELETE',
            description: `Administrador excluiu o equipamento "${assetNameDeleted}"${assetTagDeleted ? ` (Patrimônio: ${assetTagDeleted})` : ''}`
        });

        res.json({ success: true });
    }
    catch (err) { res.status(500).json({ error: `Erro interno no servidor: ${err.message}` }); }
});

export default router;