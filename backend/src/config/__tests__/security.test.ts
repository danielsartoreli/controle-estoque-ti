import { describe, expect, it, vi } from 'vitest';
import {
  getJwtSecret,
  hasUserPermission,
  isAdminRole,
  isValidNetworkTarget,
  maskApiKey,
  sanitizeAiMessages,
  securityHeadersMiddleware
} from '../security';
import { aiConfigService } from '../../services/aiConfigService';

describe('backend security helpers', () => {
  it('enforces minimum length on JWT_SECRET', () => {
    const prev = process.env.JWT_SECRET;
    try {
      process.env.JWT_SECRET = 'short-secret';
      expect(() => getJwtSecret()).toThrow(/32 characters/);

      process.env.JWT_SECRET = 'a'.repeat(32);
      expect(getJwtSecret()).toBe('a'.repeat(32));
    } finally {
      if (prev === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = prev;
    }
  });

  it('allows only admin or master roles', () => {
    expect(isAdminRole('admin')).toBe(true);
    expect(isAdminRole('MASTER')).toBe(true);
    expect(isAdminRole('user')).toBe(false);
    expect(isAdminRole('')).toBe(false);
    expect(isAdminRole(undefined)).toBe(false);
  });

  it('enforces granular user permissions while allowing admins', () => {
    expect(hasUserPermission({ role: 'admin', gerenciar: false }, 'gerenciar')).toBe(true);
    expect(hasUserPermission({ role: 'user', registrar: true, gerenciar: false }, 'registrar')).toBe(true);
    expect(hasUserPermission({ role: 'user', registrar: true, gerenciar: false }, 'gerenciar')).toBe(false);
    expect(hasUserPermission(undefined, 'visualizar')).toBe(false);
  });

  it('masks API keys without exposing the secret prefix', () => {
    expect(maskApiKey('')).toBe('');
    expect(maskApiKey('1234')).toBe('••••');
    expect(maskApiKey('nvapi-super-secret-9876')).toBe('••••••••9876');
    expect(maskApiKey('nvapi-super-secret-9876')).not.toContain('nvapi');
  });

  it('validates network targets against ping argument and command injection', () => {
    expect(isValidNetworkTarget('192.0.2.10')).toBe(true);
    expect(isValidNetworkTarget('printer-01.local')).toBe(true);
    expect(isValidNetworkTarget('-f 192.0.2.10')).toBe(false);
    expect(isValidNetworkTarget('192.0.2.10; whoami')).toBe(false);
    expect(isValidNetworkTarget('192.0.2.10 && calc')).toBe(false);
    expect(isValidNetworkTarget('')).toBe(false);
  });

  it('sanitizes AI chat messages and rejects invalid roles or empty arrays', () => {
    expect(sanitizeAiMessages([])).toBeNull();
    expect(sanitizeAiMessages([{ role: 'tool', content: 'hack' }])).toBeNull();
    expect(sanitizeAiMessages([{ role: 'user', content: 'a'.repeat(4001) }])).toBeNull();
    expect(sanitizeAiMessages([{ role: 'user', content: '  Resumo do estoque  ' }])).toEqual([
      { role: 'user', content: 'Resumo do estoque' }
    ]);
  });

  it('blocks SSRF domain suffix bypasses in aiConfigService.sanitizeBaseUrl', () => {
    expect(aiConfigService.sanitizeBaseUrl('https://integrate.api.nvidia.com/v1')).toBe('https://integrate.api.nvidia.com/v1');
    expect(aiConfigService.sanitizeBaseUrl('https://evilnvidia.com/v1')).toBe('https://integrate.api.nvidia.com/v1');
    expect(aiConfigService.sanitizeBaseUrl('http://169.254.169.254/latest/meta-data')).toBe('https://integrate.api.nvidia.com/v1');
  });

  it('sets HTTP security headers via securityHeadersMiddleware', () => {
    const headers: Record<string, string> = {};
    const req: any = { secure: true, headers: {} };
    const res: any = { setHeader: (k: string, v: string) => { headers[k] = v; } };
    const next = vi.fn();

    securityHeadersMiddleware(req, res, next);

    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Strict-Transport-Security']).toContain('max-age=31536000');
    expect(next).toHaveBeenCalledTimes(1);
  });
});
