import express from 'express';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middlewares/authMiddleware.js';
import { pollPrinters } from '../monitoringService.js';
import { GoogleGenAI } from '@google/genai';

const router = express.Router();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

router.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

router.post('/ai/description', authenticateToken, async (req, res) => {
    try {
        const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: `Gere uma descrição técnica curta (máximo 150 caracteres) para o seguinte equipamento de inventário: ${req.body.assetName}. Foque em utilidade e especificações padrão.` });
        res.json({ text: response.text });
    } catch (error) { res.status(500).json({ error: "Erro de IA ao gerar descrição." }); }
});

router.post('/ai/status', authenticateToken, async (req, res) => {
    try {
        const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: `Baseado nesta lista de ativos, dê um insight rápido sobre a saúde do inventário: ${req.body.assets}. Seja direto e profissional em Português.` });
        res.json({ text: response.text });
    } catch (error) { res.status(500).json({ error: "Erro de IA ao gerar status." }); }
});

router.post('/ai/chat', authenticateToken, async (req, res) => {
    try {
        const { messages, key, model } = req.body;
        
        let apiKey = key || process.env.NVIDIA_API_KEY;
        
        if (!apiKey) {
            return res.status(400).json({ error: { message: "API Key não configurada." } });
        }
        
        const response = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model: model || "nvidia/nemotron-4-340b-instruct",
                messages: messages
            })
        });
        
        if (!response.ok) {
            const errBody = await response.json().catch(() => ({}));
            return res.status(response.status).json(errBody);
        }
        
        const data = await response.json();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: { message: error.message } });
    }
});

router.get('/activities', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM activities ORDER BY created_at DESC LIMIT 50');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: 'Erro interno no servidor.' }); }
});

router.post('/monitoring/poll', authenticateToken, requireAdmin, async (req, res) => {
    try { res.json({ success: true, message: 'Varredura manual concluida', summary: await pollPrinters() }); } 
    catch (err) { res.status(500).json({ error: 'Erro interno no servidor.' }); }
});
export default router;