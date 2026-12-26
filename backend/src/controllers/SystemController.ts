import { Request, Response } from 'express';
import { SystemService } from '../services/SystemService.js';
import { aiConfigService } from '../services/aiConfigService.js';

export class SystemController {
    private systemService: SystemService;

    constructor() {
        this.systemService = new SystemService();
    }

    getHealth = (req: Request, res: Response) => {
        res.json({ status: 'ok', timestamp: new Date().toISOString() });
    };

    getAiConfig = async (req: Request, res: Response) => {
        try {
            const config = aiConfigService.getPublicConfig();
            res.json(config);
        } catch (error) {
            console.error('Error fetching AI config:', error);
            res.status(500).json({ error: 'Erro ao buscar configuracoes de IA.' });
        }
    };

    saveAiConfig = async (req: Request, res: Response) => {
        try {
            const { apiKey, model, baseUrl, customDescriptionPrompt, customStatusPrompt } = req.body;
            const updated = aiConfigService.updateConfig({
                apiKey,
                model,
                baseUrl,
                customDescriptionPrompt,
                customStatusPrompt,
            });
            res.json({ success: true, message: 'Configuracoes de IA salvas com sucesso no servidor.', config: updated });
        } catch (error) {
            console.error('Error saving AI config:', error);
            res.status(500).json({ error: 'Erro ao salvar configuracoes de IA.' });
        }
    };

    testAiConnection = async (req: Request, res: Response) => {
        try {
            const result = await this.systemService.testNvidiaConnection();
            res.json(result);
        } catch (error) {
            console.error('Error testing NVIDIA API:', error);
            res.status(500).json({ success: false, error: 'Erro de execucao no teste da NVIDIA API.' });
        }
    };

    generateAssetDescription = async (req: Request, res: Response) => {
        try {
            if (!req.body.assetName) {
                res.status(400).json({ error: 'Nome do ativo nao fornecido.' });
                return;
            }
            const text = await this.systemService.generateAssetDescription(req.body.assetName);
            res.json({ text });
        } catch (error) {
            console.error('AI Error:', error);
            res.status(500).json({ error: "Erro de IA ao gerar descrição." });
        }
    };

    generateInventoryStatus = async (req: Request, res: Response) => {
        try {
            const text = await this.systemService.generateInventoryStatus(req.body.assets || '');
            res.json({ text });
        } catch (error) {
            console.error('AI Error:', error);
            res.status(500).json({ error: "Erro de IA ao gerar status." });
        }
    };

    getActivities = async (req: Request, res: Response) => {
        try {
            const activities = await this.systemService.getRecentActivities();
            res.json(activities);
        } catch (error) {
            console.error('Database Error:', error);
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    pollMonitoring = async (req: Request, res: Response) => {
        try {
            const summary = await this.systemService.runManualMonitoringPoll();
            res.json({ success: true, message: 'Varredura manual concluida', summary });
        } catch (error) {
            console.error('Monitoring Error:', error);
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };
}
