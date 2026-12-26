import pool from '../db.js';
import { TransferRepository } from '../repositories/TransferRepository.js';
import { createActivityLog } from '../utils/activityLogger.js';
import { formatName } from '../utils/formatters.js';

export class TransferService {
    private transferRepository: TransferRepository;

    constructor() {
        this.transferRepository = new TransferRepository();
    }

    async getAllTransfers() {
        return await this.transferRepository.findAll();
    }

    async getAssetHistory(assetId: string) {
        return await this.transferRepository.findByAssetId(assetId);
    }

    async createTransfers(bodyData: any) {
        const isBulk = Array.isArray(bodyData.assets);
        const assetsToTransfer = isBulk ? bodyData.assets : [{ assetId: bodyData.assetId, assetName: bodyData.assetName, assetTag: bodyData.assetTag }];
        let { departureDate, destination, responsible, notes } = bodyData;
        responsible = formatName(responsible);

        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            const insertIds = [];
            
            for (const item of assetsToTransfer) {
                const insertId = await this.transferRepository.create({
                    assetId: item.assetId,
                    assetName: item.assetName,
                    assetTag: item.assetTag,
                    departureDate,
                    destination,
                    responsible,
                    notes
                }, connection);
                
                insertIds.push(insertId);
                await createActivityLog(connection, { description: `Movimentação para ${destination}`, target: item.assetName, assetId: item.assetId, type: 'transfer' });
                await this.transferRepository.updateAssetStatus(item.assetId, 'EM_USO', responsible, connection);
            }
            
            await connection.commit();
            return { success: true, ids: insertIds, id: insertIds[0] };
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    }

    async returnTransfer(id: string, returnDate: string) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            
            const transfer = await this.transferRepository.findById(id, connection);
            if (!transfer) throw new Error('Transfer não encontrada');
            
            const assetId = transfer.assetId;
            
            await this.transferRepository.updateReturnDate(id, returnDate, connection);
            
            const assetData = await this.transferRepository.getAssetData(assetId, connection);
            if (assetData) {
                await createActivityLog(connection, { description: 'Retorno ao estoque', target: assetData.name, assetId, type: 'return' });
            }
            
            await this.transferRepository.updateAssetStatus(assetId, 'ESTOQUE', null, connection);
            
            await connection.commit();
            return { success: true };
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    }

    async updateTransfer(id: string, data: any) {
        let { departureDate, destination, responsible, notes, status } = data;
        responsible = formatName(responsible);
        
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            const transfer = await this.transferRepository.findById(id, connection);
            if (!transfer) {
                throw new Error('NOT_FOUND');
            }

            const assetId = transfer.assetId;
            const oldStatus = transfer.status;

            await this.transferRepository.update(id, { departureDate, destination, responsible, notes, status }, connection);

            if (status === 'ATIVO') {
                await this.transferRepository.updateAssetStatus(assetId, 'EM_USO', responsible, connection);
            } else if (status === 'CONCLUIDO' && oldStatus === 'ATIVO') {
                await this.transferRepository.updateAssetStatus(assetId, 'ESTOQUE', null, connection);
            }

            await connection.commit();
            return { success: true };
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    }

    async deleteTransfer(id: string) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            
            const transfer = await this.transferRepository.findById(id, connection);
            if (!transfer) {
                throw new Error('NOT_FOUND');
            }

            await this.transferRepository.delete(id, connection);

            if (String(transfer.status).toUpperCase() === 'ATIVO') {
                await this.transferRepository.updateAssetStatus(transfer.assetId, 'ESTOQUE', null, connection);
            }

            await connection.commit();
            return { success: true };
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    }
}
