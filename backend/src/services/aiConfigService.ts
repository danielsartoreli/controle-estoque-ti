export interface ServerAiConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
  customDescriptionPrompt: string;
  customStatusPrompt: string;
}

class AiConfigService {
  private config: ServerAiConfig;

  constructor() {
    this.config = {
      apiKey: process.env.NVIDIA_API_KEY || process.env.GEMINI_API_KEY || '',
      model: process.env.NVIDIA_MODEL || 'nvidia/nemotron-4-340b-instruct',
      baseUrl: this.sanitizeBaseUrl(process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1'),
      customDescriptionPrompt: process.env.NVIDIA_DESCRIPTION_PROMPT || '',
      customStatusPrompt: process.env.NVIDIA_STATUS_PROMPT || '',
    };
  }

  public getConfig(): ServerAiConfig {
    return { ...this.config };
  }

  public getPublicConfig() {
    const key = this.config.apiKey.trim();
    return {
      hasApiKey: key.length > 0,
      keyLast4: key.length >= 4 ? key.slice(-4) : '',
      model: this.config.model,
      baseUrl: this.config.baseUrl,
      customDescriptionPrompt: this.config.customDescriptionPrompt,
      customStatusPrompt: this.config.customStatusPrompt,
    };
  }

  public updateConfig(updates: Partial<ServerAiConfig>) {
    if (updates.apiKey !== undefined && updates.apiKey.trim() !== '') {
      this.config.apiKey = updates.apiKey.trim();
    }

    if (updates.model !== undefined && updates.model.trim() !== '') {
      // Basic sanitization on model identifier
      this.config.model = updates.model.trim().replace(/[^a-zA-Z0-9_\-.:/]/g, '');
    }

    if (updates.baseUrl !== undefined && updates.baseUrl.trim() !== '') {
      this.config.baseUrl = this.sanitizeBaseUrl(updates.baseUrl.trim());
    }

    if (updates.customDescriptionPrompt !== undefined) {
      this.config.customDescriptionPrompt = updates.customDescriptionPrompt.trim();
    }

    if (updates.customStatusPrompt !== undefined) {
      this.config.customStatusPrompt = updates.customStatusPrompt.trim();
    }

    return this.getPublicConfig();
  }

  /**
   * SSRF Prevention: Enforce strict domain allowlist on NVIDIA base URLs
   */
  public sanitizeBaseUrl(url: string): string {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:') {
        return 'https://integrate.api.nvidia.com/v1';
      }
      const host = parsed.hostname.toLowerCase();
      if (host !== 'integrate.api.nvidia.com' && !host.endsWith('.nvidia.com')) {
        return 'https://integrate.api.nvidia.com/v1';
      }
      return url.replace(/\/$/, '');
    } catch {
      return 'https://integrate.api.nvidia.com/v1';
    }
  }
}

export const aiConfigService = new AiConfigService();
