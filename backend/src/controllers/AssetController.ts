import { Request, Response } from 'express';
import { AssetService } from '../services/AssetService.js';

export class AssetController {
    private assetService: AssetService;

    constructor() {
        this.assetService = new AssetService();
    }

    getAll = async (req: Request, res: Response) => {
        try {
            const assets = await this.assetService.getAllAssets();
            res.json(assets);
        } catch (error: any) {
            console.error('Falha no controlador de ativos.');
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    create = async (req: Request, res: Response) => {
        try {
            const result = await this.assetService.createAsset(req.body, req.user);
            res.json(result);
        } catch (error: any) {
            console.error('Falha no controlador de ativos.');
            if (error.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Já existe um equipamento cadastrado com este número de patrimônio (assetTag).' });
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    update = async (req: Request, res: Response) => {
        try {
            const result = await this.assetService.updateAsset(req.params.id as string, req.body, req.user);
            res.json(result);
        } catch (error: any) {
            console.error('Falha no controlador de ativos.');
            if (error.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Já existe um equipamento cadastrado com este número de patrimônio (assetTag).' });
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    createBulk = async (req: Request, res: Response) => {
        try {
            const result = await this.assetService.createBulkAssets(req.body.assets);
            res.json(result);
        } catch (error: any) {
            console.error('Falha no controlador de ativos.');
            if (error.message === 'INVALID_DATA') return res.status(400).json({ error: 'Lista de ativos inválida ou vazia.' });
            if (error.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Já existe um equipamento cadastrado com este número de patrimônio (assetTag) na lista.' });
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    deleteBulk = async (req: Request, res: Response) => {
        try {
            const result = await this.assetService.deleteBulkAssets(req.body.ids);
            res.json(result);
        } catch (error: any) {
            console.error('Falha no controlador de ativos.');
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    delete = async (req: Request, res: Response) => {
        try {
            const result = await this.assetService.deleteAsset(req.params.id as string, req.user);
            res.json(result);
        } catch (error: any) {
            console.error('Falha no controlador de ativos.');
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };
}
