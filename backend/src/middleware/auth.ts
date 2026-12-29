import { logApiFailure } from './apiErrors.js';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { getJwtSecret, hasUserPermission, isAdminRole, maskApiKey } from '../config/security.js';

export { maskApiKey };

const prisma = new PrismaClient();

export interface AuthRequest extends Request {
  user?: {
    id?: string;
    username?: string;
    nome?: string;
    role?: string;
    visualizar?: boolean;
    registrar?: boolean;
    gerenciar?: boolean;
  };
}

export const authenticateToken = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ success: false, message: 'Acesso negado. Token não fornecido.' });
  }

  jwt.verify(token, getJwtSecret(), async (err, decoded) => {
    if (err || !decoded || typeof decoded !== 'object') {
      return res.status(403).json({ success: false, message: 'Token inválido ou expirado.' });
    }

    const userId = String((decoded as AuthRequest['user'])?.id || '').trim();
    if (!userId) {
      return res.status(403).json({ success: false, message: 'Token inválido.' });
    }

    try {
      // Valida existência, status ativo e permissões atuais no banco (revogação imediata)
      const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          nome: true,
          username: true,
          role: true,
          ativo: true,
          visualizar: true,
          registrar: true,
          gerenciar: true
        }
      });

      if (!dbUser || dbUser.ativo === false) {
        return res.status(403).json({ success: false, message: 'Usuário inativo ou removido.' });
      }

      req.user = dbUser;
      next();
    } catch (dbErr) {
      logApiFailure(res, '[Auth] Falha ao validar sessão no banco');
      return res.status(503).json({ success: false, message: 'Serviço temporariamente indisponível.' });
    }
  });
};

export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!isAdminRole(req.user?.role)) {
    return res.status(403).json({ success: false, message: 'Acesso restrito a administradores.' });
  }
  next();
};

export const requirePermission = (permission: 'visualizar' | 'registrar' | 'gerenciar') =>
  (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!hasUserPermission(req.user, permission)) {
      return res.status(403).json({ success: false, message: 'Permissão insuficiente para esta operação.' });
    }
    next();
  };
