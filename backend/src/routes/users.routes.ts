import { logApiFailure } from '../middleware/apiErrors.js';
import { Router } from 'express';
import { Prisma, PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { AuthRequest, requireAdmin } from '../middleware/auth.js';

const router = Router();
const prisma = new PrismaClient();
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Muitas redefinições de senha. Aguarde alguns minutos.' }
});

router.get('/', requireAdmin, async (_req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, nome: true, username: true, role: true, visualizar: true, registrar: true, gerenciar: true }
    });
    res.json(users);
  } catch (error) {
    logApiFailure(res, 'Erro ao listar usuários');
    res.status(500).json({ success: false, message: 'Erro ao listar usuários.' });
  }
});

router.post('/', requireAdmin, async (req, res) => {
  try {
    const nome = typeof req.body?.nome === 'string' ? req.body.nome.trim() : '';
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = req.body?.role === 'admin' ? 'admin' : 'user';
    const permissions = req.body?.permissions;

    if (!nome || !username || nome.length > 120 || username.length > 80 || password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Informe nome, usuário e senha entre ${MIN_PASSWORD_LENGTH} e ${MAX_PASSWORD_LENGTH} caracteres.`
      });
    }

    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) return res.status(409).json({ success: false, message: 'Username já existe.' });

    const hashed = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        nome,
        username,
        password: hashed,
        role,
        visualizar: permissions?.visualizar ?? true,
        registrar: permissions?.registrar ?? true,
        gerenciar: permissions?.gerenciar ?? true,
      }
    });
    const { password: _, ...userInfo } = user;
    res.status(201).json({ success: true, user: userInfo });
  } catch (error) {
    logApiFailure(res, 'Erro ao criar usuário');
    res.status(500).json({ success: false, message: 'Erro ao criar usuário.' });
  }
});

router.delete('/:id', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const targetId = String(req.params.id);
    if (req.user?.id && targetId === req.user.id) {
      return res.status(400).json({ success: false, message: 'Não é permitido excluir o próprio usuário autenticado.' });
    }
    await prisma.user.delete({ where: { id: targetId } });
    res.json({ success: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return res.status(404).json({ success: false, message: 'Usuário não encontrado.' });
    }
    logApiFailure(res, 'Erro ao remover usuário');
    res.status(500).json({ success: false, message: 'Erro ao remover usuário.' });
  }
});

router.post('/:id/reset', requireAdmin, passwordResetLimiter, async (req, res) => {
  try {
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `A nova senha deve ter entre ${MIN_PASSWORD_LENGTH} e ${MAX_PASSWORD_LENGTH} caracteres.`
      });
    }

    const hashed = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: String(req.params.id) },
      data: { password: hashed }
    });
    res.json({ success: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return res.status(404).json({ success: false, message: 'Usuário não encontrado.' });
    }
    logApiFailure(res, 'Erro ao redefinir senha');
    res.status(500).json({ success: false, message: 'Erro ao redefinir senha.' });
  }
});

export default router;
