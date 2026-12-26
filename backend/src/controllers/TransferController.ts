import { Request, Response } from 'express';
import { TransferService } from '../services/TransferService.js';

export class TransferController {
    private transferService: TransferService;

    constructor() {
        this.transferService = new TransferService();
    }

    getAll = async (req: Request, res: Response) => {
        try {
            const transfers = await this.transferService.getAllTransfers();
            res.json(transfers);
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    getAssetHistory = async (req: Request, res: Response) => {
        try {
            const history = await this.transferService.getAssetHistory(req.params.assetId as string);
            res.json(history);
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    create = async (req: Request, res: Response) => {
        try {
            const result = await this.transferService.createTransfers(req.body);
            res.json(result);
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    returnTransfer = async (req: Request, res: Response) => {
        try {
            const result = await this.transferService.returnTransfer(req.params.id as string, req.body.returnDate);
            res.json(result);
        } catch (error: any) {
            console.error(error);
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    update = async (req: Request, res: Response) => {
        try {
            const result = await this.transferService.updateTransfer(req.params.id as string, req.body);
            res.json(result);
        } catch (error: any) {
            console.error(error);
            if (error.message === 'NOT_FOUND') return res.status(404).json({ error: 'Movimentação não encontrada.' });
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    delete = async (req: Request, res: Response) => {
        try {
            const result = await this.transferService.deleteTransfer(req.params.id as string);
            res.json(result);
        } catch (error: any) {
            console.error(error);
            if (error.message === 'NOT_FOUND') return res.status(404).json({ error: 'Movimentação não encontrada.' });
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };
}
