import { AssetRepository } from '../repositories/AssetRepository.js';
import pool from '../db.js';
import { createActivityLog } from '../utils/activityLogger.js';
import { createAuditLog } from '../utils/auditLogger.js';
import { formatName } from '../utils/formatters.js';

export class AssetService {
    private assetRepository: AssetRepository;

    constructor() {
        this.assetRepository = new AssetRepository();
    }

    async getAllAssets() {
        return await this.assetRepository.findAll();
    }

    async createAsset(assetData: any, userContext: any) {
        assetData.assetTag = assetData.assetTag === '' ? null : assetData.assetTag;
        assetData.assignedUser = formatName(assetData.assignedUser);

        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            const insertId = await this.assetRepository.create(assetData, connection);
            
            await createActivityLog(connection, { 
                description: assetData.status === 'ESTOQUE' ? 'Entrada em estoque' : 'Ativo cadastrado', 
                target: assetData.name, 
                assetId: insertId, 
                type: 'addition' 
            });
            
            await createAuditLog(connection, {
                userId: userContext?.id,
                userName: userContext?.name,
                action: 'ASSET_CREATE',
                description: `Administrador cadastrou o equipamento "${assetData.name}" (Patrimônio: ${assetData.assetTag || 'N/A'}, Categoria: ${assetData.category})`
            });

            await connection.commit();
            return { id: insertId };
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    }

    async updateAsset(id: string, assetData: any, userContext: any) {
        assetData.assetTag = assetData.assetTag === '' ? null : assetData.assetTag;
        assetData.assignedUser = formatName(assetData.assignedUser);

        await this.assetRepository.update(id, assetData);

        await createAuditLog(pool, {
            userId: userContext?.id,
            userName: userContext?.name,
            action: 'ASSET_UPDATE',
            description: `Administrador atualizou os dados do equipamento "${assetData.name}" (Patrimônio: ${assetData.assetTag || 'N/A'}, Categoria: ${assetData.category})`
        });

        return { success: true };
    }

    async createBulkAssets(assets: any[]) {
        if (!Array.isArray(assets) || assets.length === 0) {
            throw new Error('INVALID_DATA');
        }

        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            const insertedIds = [];
            for (const asset of assets) {
                asset.assetTag = asset.assetTag === '' ? null : asset.assetTag;
                asset.assignedUser = formatName(asset.assignedUser);

                const insertId = await this.assetRepository.create(asset, connection);
                insertedIds.push(insertId);
                await createActivityLog(connection, { 
                    description: asset.status === 'ESTOQUE' ? 'Entrada em estoque' : 'Ativo cadastrado', 
                    target: asset.name, 
                    assetId: insertId, 
                    type: 'addition' 
                });
            }
            await connection.commit();
            return { success: true, ids: insertedIds };
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    }

    async deleteAsset(id: string, userContext: any) {
        const asset = await this.assetRepository.findById(id);
        const assetNameDeleted = asset ? asset.name : `ID ${id}`;
        const assetTagDeleted = asset ? asset.assetTag : '';

        await this.assetRepository.delete(id);

        await createAuditLog(pool, {
            userId: userContext?.id,
            userName: userContext?.name,
            action: 'ASSET_DELETE',
            description: `Administrador excluiu o equipamento "${assetNameDeleted}"${assetTagDeleted ? ` (Patrimônio: ${assetTagDeleted})` : ''}`
        });

        return { success: true };
    }

    async deleteBulkAssets(ids: string[]) {
        if (!ids || ids.length === 0) return { success: true, count: 0 };
        await this.assetRepository.deleteBulk(ids);
        return { success: true, count: ids.length };
    }
}
