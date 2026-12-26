import pool from '../db.js';

export class AssetRepository {
    async findAll() {
        const [rows] = await pool.query('SELECT * FROM assets');
        return rows;
    }

    async findById(id: string, connection?: any) {
        const db = connection || pool;
        const [rows] = await db.query('SELECT name, assetTag FROM assets WHERE id = ? LIMIT 1', [id]);
        return rows[0];
    }

    async create(asset: any, connection: any) {
        const [result] = await connection.query(
            'INSERT INTO assets (assetTag, name, serialNumber, imei, category, model, observations, department, assignedUser, assignedEmail, status, imageUrl, purchasePrice, purchaseDate, depreciationMonths, warrantyExpiration, ram, storage, invoice_number, invoice_total, invoice_xml, invoice_file_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [asset.assetTag, asset.name, asset.serialNumber, asset.imei, asset.category, asset.model, asset.observations, asset.department, asset.assignedUser, asset.assignedEmail, asset.status, asset.imageUrl, asset.purchasePrice, asset.purchaseDate, asset.depreciationMonths, asset.warrantyExpiration, asset.ram, asset.storage, asset.invoice_number, asset.invoice_total, asset.invoice_xml, asset.invoice_file_url]
        );
        return result.insertId;
    }

    async update(id: string, asset: any, connection?: any) {
        const db = connection || pool;
        await db.query(
            'UPDATE assets SET assetTag = ?, name = ?, serialNumber = ?, imei = ?, category = ?, model = ?, observations = ?, department = ?, assignedUser = ?, assignedEmail = ?, status = ?, imageUrl = ?, purchasePrice = ?, purchaseDate = ?, depreciationMonths = ?, warrantyExpiration = ?, ram = ?, storage = ?, invoice_number = ?, invoice_total = ?, invoice_xml = ?, invoice_file_url = ? WHERE id = ?',
            [asset.assetTag, asset.name, asset.serialNumber, asset.imei, asset.category, asset.model, asset.observations, asset.department, asset.assignedUser, asset.assignedEmail, asset.status, asset.imageUrl, asset.purchasePrice, asset.purchaseDate, asset.depreciationMonths, asset.warrantyExpiration, asset.ram, asset.storage, asset.invoice_number, asset.invoice_total, asset.invoice_xml, asset.invoice_file_url, id]
        );
    }

    async delete(id: string, connection?: any) {
        const db = connection || pool;
        await db.query('DELETE FROM assets WHERE id = ?', [id]);
    }

    async deleteBulk(ids: string[], connection?: any) {
        const db = connection || pool;
        await db.query('DELETE FROM assets WHERE id IN (?)', [ids]);
    }
}
