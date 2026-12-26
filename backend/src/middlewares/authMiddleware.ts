import jwt from 'jsonwebtoken';
import pool from '../db.js';
import { getJwtSecret } from '../config/security.js';

const JWT_SECRET = getJwtSecret();

export const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (token == null) return res.status(401).json({ error: 'Token nao fornecido' });

    jwt.verify(token, JWT_SECRET, async (err, decoded) => {
        if (err) return res.status(403).json({ error: 'Sessao expirada ou token invalido' });
        
        try {
            // Verifica se o usuário ainda existe e se está ativo no banco de dados
            const [rows] = await pool.query('SELECT permission, active FROM users WHERE id = ? LIMIT 1', [decoded.id]);
            if (rows.length === 0 || rows[0].active === 0 || rows[0].active === false) {
                return res.status(403).json({ error: 'Usuario desativado ou removido do sistema.' });
            }
            // Sincroniza a permissão em tempo real
            req.user = { ...decoded, permission: rows[0].permission };
            next();
        } catch (dbErr) {
            // Erro de banco durante verificação de sessão — NÃO fazer fallback silencioso,
            // pois isso permitiria acesso de usuários suspensos/deletados durante falhas.
            console.error('[Auth] Erro ao verificar usuário no banco:', dbErr.message);
            return res.status(503).json({ error: 'Serviço temporariamente indisponível. Tente novamente em instantes.' });
        }
    });
};

export const requireAdmin = (req, res, next) => {
    const permission = String(req.user?.permission || '').toUpperCase();
    if (permission !== 'ADMIN' && permission !== 'MASTER') {
        return res.status(403).json({ error: 'Acesso restrito a administradores.' });
    }
    next();
};

export const requireMaster = (req, res, next) => {
    const permission = String(req.user?.permission || '').toUpperCase();
    if (permission !== 'MASTER') {
        return res.status(403).json({ error: 'Acesso restrito ao Administrador Full (Master).' });
    }
    next();
};
