import { Request, Response } from 'express';
import { ComodatoService } from '../services/ComodatoService.js';

export class ComodatoController {
    private comodatoService: ComodatoService;

    constructor() {
        this.comodatoService = new ComodatoService();
    }

    getAll = async (req: Request, res: Response) => {
        try {
            const comodatos = await this.comodatoService.getAllComodatos();
            res.json(comodatos);
        } catch (error) {
            console.error('Database Error:', error);
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    create = async (req: Request, res: Response) => {
        try {
            const result = await this.comodatoService.createComodato(req.body);
            res.json(result);
        } catch (error) {
            console.error('Database Error:', error);
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    updateFileUrl = async (req: Request, res: Response) => {
        try {
            const { id } = req.params;
            const { fileUrl } = req.body;
            await this.comodatoService.updateFileUrl(id as string, fileUrl);
            res.json({ message: 'Termo de comodato atualizado com sucesso.' });
        } catch (error) {
            console.error('Erro ao atualizar termo de comodato:', error);
            res.status(500).json({ error: 'Erro interno no servidor ao atualizar o termo de comodato.' });
        }
    };
}
