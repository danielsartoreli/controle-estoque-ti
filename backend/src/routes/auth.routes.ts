import { logApiFailure } from '../middleware/apiErrors.js';
import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { getJwtSecret } from '../config/security.js';

const router = Router();
const prisma = new PrismaClient();
const JWT_SECRET = getJwtSecret();

// Camada 1: bloqueio de força bruta por IP
const loginIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Muitas tentativas de login. Tente novamente em 15 minutos.' }
});

// Camada 2: bloqueio direcionado por IP (normalizado IPv4/IPv6) + conta alvo
const loginAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase().slice(0, 100) : '';
    const ipKey = ipKeyGenerator(req.ip || '127.0.0.1');
    return `${ipKey}:${username}`;
  },
  message: { success: false, message: 'Conta temporariamente protegida após várias tentativas incorretas. Aguarde 15 minutos.' }
});

router.post('/login', loginIpLimiter, loginAccountLimiter, async (req, res) => {
  try {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password || username.length > 100 || password.length > 128) {
      return res.status(400).json({ success: false, message: 'Usuário e senha inválidos.' });
    }

    const user = await prisma.user.findUnique({ where: { username } });

    if (!user || user.ativo === false) {
      return res.status(401).json({ success: false, message: 'Credenciais inválidas.' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Credenciais inválidas.' });
    }

    const userInfo = {
      id: user.id,
      nome: user.nome,
      username: user.username,
      role: user.role,
      visualizar: user.visualizar,
      registrar: user.registrar,
      gerenciar: user.gerenciar,
    };

    const token = jwt.sign(userInfo, JWT_SECRET, { expiresIn: '12h' });

    res.json({ success: true, user: userInfo, token });
  } catch (error) {
    logApiFailure(res, 'Login error');
    res.status(500).json({ success: false, message: 'Erro interno durante a autenticação.' });
  }
});

export default router;
