import { SystemRepository } from '../repositories/SystemRepository.js';
import { pollPrinters } from '../monitoringService.js';
import { aiConfigService } from './aiConfigService.js';

export class SystemService {
    private systemRepository: SystemRepository;

    constructor() {
        this.systemRepository = new SystemRepository();
    }

    async getRecentActivities() {
        return await this.systemRepository.getRecentActivities();
    }

    private async callNvidiaApi(prompt: string, maxTokens: number = 256): Promise<string> {
        const config = aiConfigService.getConfig();
        if (!config.apiKey) {
            throw new Error('NVIDIA_API_KEY nao configurada no servidor.');
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 seconds timeout

        try {
            const endpoint = `${config.baseUrl}/chat/completions`;
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${config.apiKey}`
                },
                body: JSON.stringify({
                    model: config.model || 'nvidia/nemotron-4-340b-instruct',
                    messages: [
                        {
                            role: 'system',
                            content: 'Voce e um assistente especializado em gestao de ativos de TI corporativos. Responda em Portugues do Brasil de forma concisa e profissional.'
                        },
                        {
                            role: 'user',
                            content: prompt
                        }
                    ],
                    temperature: 0.3,
                    max_tokens: maxTokens
                }),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                const errText = await response.text();
                console.error(`NVIDIA API Error status ${response.status}:`, errText);
                if (response.status === 429) {
                    return 'Limite de requisicoes atingido na API NVIDIA. Tente novamente em breve.';
                }
                return 'Nao foi possivel obter resposta da IA no momento.';
            }

            const data = await response.json();
            const text = data.choices?.[0]?.message?.content?.trim();
            if (!text) {
                return 'Descricao indisponivel no momento.';
            }
            return text;
        } catch (error: any) {
            clearTimeout(timeoutId);
            if (error.name === 'AbortError') {
                console.error('NVIDIA API Call timed out after 8s');
                return 'Tempo de resposta excedido ao comunicar com a IA.';
            }
            console.error('NVIDIA API Fetch Error:', error);
            return 'Erro ao comunicar com o serviço de IA.';
        }
    }

    async generateAssetDescription(assetName: string): Promise<string> {
        const config = aiConfigService.getConfig();
        const baseInstruction = config.customDescriptionPrompt
            ? config.customDescriptionPrompt
            : 'Gere uma descrição técnica curta (máximo 150 caracteres) para o seguinte equipamento de inventário:';
        
        const fullPrompt = `${baseInstruction} ${assetName}. Foque em utilidade e especificações padrão.`;
        return await this.callNvidiaApi(fullPrompt, 200);
    }

    async generateInventoryStatus(assetsData: string): Promise<string> {
        const config = aiConfigService.getConfig();
        const baseInstruction = config.customStatusPrompt
            ? config.customStatusPrompt
            : 'Baseado nesta lista de ativos, dê um insight rápido sobre a saúde do inventário:';
        
        const fullPrompt = `${baseInstruction} ${assetsData}. Seja direto e profissional.`;
        return await this.callNvidiaApi(fullPrompt, 400);
    }

    async testNvidiaConnection(): Promise<{ success: boolean; message: string; sampleResponse?: string }> {
        const config = aiConfigService.getConfig();
        if (!config.apiKey) {
            return {
                success: false,
                message: 'NVIDIA API Key nao esta configurada no servidor. Insira uma chave valida.'
            };
        }

        try {
            const testResult = await this.callNvidiaApi('Responda apenas com a palavra OK se a conexao estiver funcionando.', 20);
            if (testResult.toLowerCase().includes('ok') || testResult.length > 0) {
                return {
                    success: true,
                    message: 'Conexao com a NVIDIA API estabelecida com sucesso!',
                    sampleResponse: testResult
                };
            }
            return {
                success: false,
                message: `Resposta inesperada da API NVIDIA: ${testResult}`
            };
        } catch (err: any) {
            return {
                success: false,
                message: `Falha no teste da NVIDIA API: ${err.message || err}`
            };
        }
    }

    async runManualMonitoringPoll() {
        return await pollPrinters();
    }
}
