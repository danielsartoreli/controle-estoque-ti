import { ComodatoRepository } from '../repositories/ComodatoRepository.js';
import pool from '../db.js';
import { createActivityLog } from '../utils/activityLogger.js';
import { formatName } from '../utils/formatters.js';

export class ComodatoService {
    private comodatoRepository: ComodatoRepository;

    constructor() {
        this.comodatoRepository = new ComodatoRepository();
    }

    async getAllComodatos() {
        return await this.comodatoRepository.findAll();
    }

    async updateFileUrl(id: string, fileUrl: string | null) {
        await this.comodatoRepository.updateFileUrl(id, fileUrl);
    }

    async createComodato(data: any) {
        let { assetId, assetName, assetTag, employeeName, employeeDocument, date, status, employeeRg, employeeRole } = data;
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
            return { id: result.insertId };
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    }
}
