import type { Request, Response, NextFunction } from 'express';

const MINIMUM_JWT_SECRET_LENGTH = 32;
const SAFE_NETWORK_TARGET_PATTERN = /^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
const ALLOWED_AI_ROLES = new Set(['system', 'user', 'assistant']);

export const getJwtSecret = (): string => {
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret || jwtSecret.length < MINIMUM_JWT_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET must be configured with at least ${MINIMUM_JWT_SECRET_LENGTH} characters.`);
  }

  return jwtSecret;
};

export const isAdminRole = (role?: string | null): boolean => {
  const normalized = String(role || '').trim().toLowerCase();
  return normalized === 'admin' || normalized === 'master';
};

export const hasUserPermission = (
  user: { role?: string; visualizar?: boolean; registrar?: boolean; gerenciar?: boolean } | undefined,
  permission: 'visualizar' | 'registrar' | 'gerenciar'
): boolean => {
  if (!user) return false;
  if (isAdminRole(user.role)) return true;
  return user[permission] === true;
};

export const maskApiKey = (apiKey?: string | null): string => {
  const clean = String(apiKey || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••••••${clean.slice(-4)}`;
};

export const isValidNetworkTarget = (target?: string | null): boolean => {
  const clean = String(target || '').trim();
  if (!clean || clean.startsWith('-')) return false;
  return SAFE_NETWORK_TARGET_PATTERN.test(clean);
};

export const sanitizeAiMessages = (
  rawMessages: unknown
): Array<{ role: string; content: string }> | null => {
  if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > 30) {
    return null;
  }

  const sanitized: Array<{ role: string; content: string }> = [];
  for (const msg of rawMessages) {
    if (!msg || typeof msg !== 'object') return null;
    const role = String((msg as Record<string, unknown>).role || '').trim().toLowerCase();
    const content = typeof (msg as Record<string, unknown>).content === 'string'
      ? (msg as Record<string, unknown>).content.trim()
      : '';
    if (!ALLOWED_AI_ROLES.has(role) || !content || content.length > 4000) {
      return null;
    }
    sanitized.push({ role, content });
  }

  return sanitized;
};

export const securityHeadersMiddleware = (req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-XSS-Protection', '0');

  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  next();
};
