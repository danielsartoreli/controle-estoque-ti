import pool from '../db.js';

export class TransferRepository {
    async findAll() {
        const [rows] = await pool.query('SELECT * FROM transfers ORDER BY departureDate DESC');
        return rows;
    }

    async findById(id: string, connection?: any) {
        const db = connection || pool;
        const [rows] = await db.query('SELECT assetId, status FROM transfers WHERE id = ?', [id]);
        return rows[0];
    }

    async findByAssetId(assetId: string) {
        const [rows] = await pool.query('SELECT * FROM transfers WHERE assetId = ? ORDER BY departureDate DESC', [assetId]);
        return rows;
    }

    async create(data: any, connection: any) {
        const [result] = await connection.query(
            'INSERT INTO transfers (assetId, assetName, assetTag, departureDate, destination, responsible, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [data.assetId, data.assetName, data.assetTag, data.departureDate, data.destination, data.responsible, 'ATIVO', data.notes]
        );
        return result.insertId;
    }

    async update(id: string, data: any, connection: any) {
        await connection.query(
            'UPDATE transfers SET departureDate = ?, destination = ?, responsible = ?, notes = ?, status = ? WHERE id = ?',
            [data.departureDate, data.destination, data.responsible, data.notes, data.status, id]
        );
    }

    async updateReturnDate(id: string, returnDate: string, connection: any) {
        await connection.query('UPDATE transfers SET returnDate = ?, status = \'CONCLUIDO\' WHERE id = ?', [returnDate, id]);
    }

    async delete(id: string, connection: any) {
        await connection.query('DELETE FROM transfers WHERE id = ?', [id]);
    }

    async updateAssetStatus(assetId: string, status: string, assignedUser: string | null, connection: any) {
        await connection.query('UPDATE assets SET status = ?, assignedUser = ? WHERE id = ?', [status, assignedUser, assetId]);
    }

    async getAssetData(assetId: string, connection: any) {
        const [assetData] = await connection.query('SELECT name FROM assets WHERE id = ?', [assetId]);
        return assetData[0];
    }
}
