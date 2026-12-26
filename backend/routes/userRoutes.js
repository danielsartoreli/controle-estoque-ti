import express from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import pool from '../db.js';
import rateLimit from 'express-rate-limit';
import { authenticateToken, requireAdmin, requireMaster } from '../middlewares/authMiddleware.js';
import { formatName } from '../utils/formatters.js';
import { createAuditLog } from '../utils/auditLogger.js';
import { getJwtSecret } from '../config/security.js';

const router = express.Router();
const BCRYPT_SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS || 12);
const JWT_SECRET = getJwtSecret();

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { error: 'Muitas tentativas de acesso. Por favor, aguarde 15 minutos e tente novamente.' },
    standardHeaders: true,
    skip: (req) => {
        // Ignora o rate limit apenas em modo de desenvolvimento via variável de ambiente
        if (process.env.NODE_ENV === 'development' || process.env.DISABLE_RATE_LIMIT === 'true') {
            return true;
        }
        return false;
    }
});

const DEFAULT_USER_ROLE = 'Usuario';
const DEFAULT_USER_PERMISSION = 'COMMON';
const DEFAULT_USER_AVATAR = null;
const ALLOWED_USER_PERMISSIONS = new Set(['MASTER', 'ADMIN', 'COMMON']);
const SQL_IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

const safeIdentifier = (value) => {
    if (!SQL_IDENTIFIER_PATTERN.test(value)) throw new Error(`Invalid SQL identifier: ${value}`);
    return value;
};

const safeColumnList = (columns) => columns.map(safeIdentifier).join(', ');

const safeUpdateList = (updates) => updates.map((update) => {
    const match = update.match(/^([A-Za-z_][A-Za-z0-9_]*) = \?$/);
    if (!match) throw new Error('Invalid SQL update expression.');
    return safeIdentifier(match[1]) + ' = ?';
}).join(', ');

let usersTableColumnsPromise = null;

const getUsersTableColumns = async () => {
    if (!usersTableColumnsPromise) {
        usersTableColumnsPromise = pool
            .getTableColumns('users')
            .then((columns) => new Set(columns))
            .catch((error) => {
                usersTableColumnsPromise = null;
                throw error;
            });
    }
    return usersTableColumnsPromise;
};

const buildUsersSelectColumns = async (...optionalColumns) => {
    const availableColumns = await getUsersTableColumns();
    const columns = ['id', 'name', 'email'];
    for (const column of optionalColumns) {
        if (availableColumns.has(column)) columns.push(column);
    }
    return columns;
};

const normalizeUserRow = (row) => {
    const isFakeEmail = row.email && String(row.email).startsWith('no-email-') && String(row.email).endsWith('@local.com');
    return {
        id: row.id,
        name: row.name,
        email: isFakeEmail ? '' : row.email,
        role: row.role || DEFAULT_USER_ROLE,
        avatarUrl: row.avatarUrl || DEFAULT_USER_AVATAR,
        permission: row.permission || DEFAULT_USER_PERMISSION,
        created_at: row.created_at || null,
        active: row.active === undefined ? 1 : (row.active ? 1 : 0)
    };
};

const normalizeTextField = (value) => String(value || '').trim();
const getRoleForPermission = (permission) => {
    if (permission === 'MASTER') return 'Administrador Full';
    if (permission === 'ADMIN') return 'Administrator';
    return DEFAULT_USER_ROLE;
};

const buildUsersInsertPayload = async ({ name, email, password, permission }) => {
    const availableColumns = await getUsersTableColumns();
    const columns = ['name', 'email', 'password'];
    const values = [name, email, password];

    if (availableColumns.has('role')) { columns.push('role'); values.push(getRoleForPermission(permission)); }
    if (availableColumns.has('permission')) { columns.push('permission'); values.push(permission); }
    if (availableColumns.has('avatarUrl')) { columns.push('avatarUrl'); values.push(DEFAULT_USER_AVATAR); }
    if (availableColumns.has('active')) { columns.push('active'); values.push(1); }

    return { columns, values };
};

const getUsersOrderByClause = async () => {
    const availableColumns = await getUsersTableColumns();
    return availableColumns.has('created_at') ? ' ORDER BY created_at DESC, name ASC' : ' ORDER BY name ASC';
};

router.get('/users', authenticateToken, requireMaster, async (req, res) => {
    try {
        const selectedColumns = await buildUsersSelectColumns('role', 'avatarUrl', 'permission', 'created_at', 'active');
        const orderByClause = await getUsersOrderByClause();
        const columns = safeColumnList(selectedColumns);
        const [rows] = await pool.query('SELECT ' + columns + ' FROM users' + orderByClause);
        res.json(rows.map(normalizeUserRow));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/users', authenticateToken, requireMaster, async (req, res) => {
    const name = formatName(normalizeTextField(req.body?.name));
    let email = normalizeTextField(req.body?.email).toLowerCase();
    const password = normalizeTextField(req.body?.password);
    const permission = normalizeTextField(req.body?.permission).toUpperCase() || DEFAULT_USER_PERMISSION;

    if (!email) {
        email = `no-email-${crypto.randomBytes(4).toString('hex')}@local.com`;
    }

    try {
        if (!name || !password) return res.status(400).json({ error: 'Nome e senha sao obrigatorios.' });
        if (!ALLOWED_USER_PERMISSIONS.has(permission)) return res.status(400).json({ error: 'Permissao invalida.' });
        if (password.length < 8) return res.status(400).json({ error: 'A senha provisoria deve ter pelo menos 8 caracteres.' });

        const [existingUsers] = await pool.query('SELECT id FROM users WHERE LOWER(name) = LOWER(?) OR LOWER(email) = LOWER(?) LIMIT 1', [name, email]);
        if (existingUsers.length > 0) return res.status(409).json({ error: 'Ja existe um usuario com este nome ou e-mail.' });

        const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
        const { columns, values } = await buildUsersInsertPayload({ name, email, password: hashedPassword, permission });
        const placeholders = columns.map(() => '?').join(', ');
        const safeColumns = safeColumnList(columns);
        const [result] = await pool.query('INSERT INTO users (' + safeColumns + ') VALUES (' + placeholders + ')', values);

        const selectedColumns = await buildUsersSelectColumns('role', 'avatarUrl', 'permission', 'created_at', 'active');
        const selectedColumnSql = safeColumnList(selectedColumns);
        const [rows] = await pool.query('SELECT ' + selectedColumnSql + ' FROM users WHERE id = ? LIMIT 1', [result.insertId]);
        const user = rows.length > 0 ? normalizeUserRow(rows[0]) : normalizeUserRow({ id: result.insertId, name, email, role: getRoleForPermission(permission), permission, avatarUrl: DEFAULT_USER_AVATAR, created_at: null, active: 1 });
        
        await createAuditLog(pool, {
            userId: req.user?.id,
            userName: req.user?.name,
            action: 'USER_CREATE',
            description: `Administrador Full criou o usuário "${name}" com permissão "${permission}"`
        });

        res.status(201).json({ user });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ja existe um usuario com este nome ou e-mail.' });
        res.status(500).json({ error: 'Erro interno no servidor.' });
    }
});

router.put('/users/:id', authenticateToken, requireMaster, async (req, res) => {
    const userId = req.params.id;
    const name = formatName(normalizeTextField(req.body?.name));
    let email = normalizeTextField(req.body?.email).toLowerCase();
    const password = normalizeTextField(req.body?.password);
    const permission = normalizeTextField(req.body?.permission).toUpperCase() || DEFAULT_USER_PERMISSION;
    const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : 1;

    if (!email) {
        email = `no-email-${crypto.randomBytes(4).toString('hex')}@local.com`;
    }

    try {
        if (!name) return res.status(400).json({ error: 'Nome e obrigatorio.' });
        if (password && password.length < 8) return res.status(400).json({ error: 'A nova senha deve ter pelo menos 8 caracteres.' });
        const [existingUsers] = await pool.query('SELECT id FROM users WHERE (LOWER(name) = LOWER(?) OR LOWER(email) = LOWER(?)) AND id <> ? LIMIT 1', [name, email, userId]);
        if (existingUsers.length > 0) return res.status(409).json({ error: 'Ja existe outro usuario com este nome ou e-mail.' });

        const [oldUserRows] = await pool.query('SELECT active FROM users WHERE id = ? LIMIT 1', [userId]);
        const oldActive = oldUserRows.length > 0 ? (oldUserRows[0].active ? 1 : 0) : 1;

        const updates = ['name = ?', 'email = ?', 'permission = ?', 'active = ?'];
        const values = [name, email, permission, active];
        if (password) {
            const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
            updates.push('password = ?');
            values.push(hashedPassword);
        }
        values.push(userId);
        await pool.query('UPDATE users SET ' + safeUpdateList(updates) + ' WHERE id = ?', values);

        const selectedColumns = await buildUsersSelectColumns('role', 'avatarUrl', 'permission', 'created_at', 'active');
        const selectedColumnSql = safeColumnList(selectedColumns);
        const [rows] = await pool.query('SELECT ' + selectedColumnSql + ' FROM users WHERE id = ? LIMIT 1', [userId]);
        
        if (oldActive !== active) {
            await createAuditLog(pool, {
                userId: req.user?.id,
                userName: req.user?.name,
                action: active ? 'USER_ACTIVATE' : 'USER_SUSPEND',
                description: active
                    ? `Administrador Full reativou o acesso do usuário "${name}"`
                    : `Administrador Full bloqueou/suspendeu o acesso do usuário "${name}" (Derrubado em tempo real)`
            });
        }
        
        await createAuditLog(pool, {
            userId: req.user?.id,
            userName: req.user?.name,
            action: 'USER_UPDATE',
            description: `Administrador Full alterou os dados do usuário "${name}" (Permissão: ${permission})`
        });

        return res.json({ user: normalizeUserRow(rows[0]) });
    } catch (err) { res.status(500).json({ error: 'Erro interno no servidor.' }); }
});

router.post('/register', authLimiter, async (req, res) => {
    const name = formatName(normalizeTextField(req.body?.name));
    const password = normalizeTextField(req.body?.password);
    const permission = 'COMMON'; // Todo novo cadastro e comum por padrao

    // Exige nome e sobrenome com pelo menos 2 letras cada.
    const nameRegex = /^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF]{2,}(?: [A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF]{2,})+$/;
    if (!nameRegex.test(name)) {
        return res.status(400).json({ error: 'Por favor, insira seu NOME e SOBRENOME reais (apenas letras).' });
    }

    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
    if (!password || !passwordRegex.test(password)) {
        return res.status(400).json({ error: 'A senha deve ter pelo menos 8 caracteres, incluindo letras e números.' });
    }

    const email = `no-email-${crypto.randomBytes(4).toString('hex')}@local.com`;

    try {
        const [existingUsers] = await pool.query('SELECT id FROM users WHERE LOWER(name) = LOWER(?) LIMIT 1', [name]);
        if (existingUsers.length > 0) return res.status(409).json({ error: 'Este nome ja esta cadastrado no sistema.' });

        const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
        const { columns, values } = await buildUsersInsertPayload({ name, email, password: hashedPassword, permission });
        const placeholders = columns.map(() => '?').join(', ');
        const safeColumns = safeColumnList(columns);
        await pool.query('INSERT INTO users (' + safeColumns + ') VALUES (' + placeholders + ')', values);

        await createAuditLog(pool, {
            userId: null,
            userName: 'Sistema/Público',
            action: 'USER_REGISTER',
            description: `Novo cadastro autônomo realizado pelo usuário "${name}"`
        });

        res.status(201).json({ success: true });
    } catch (err) { res.status(500).json({ error: 'Erro interno no servidor.' }); }
});

router.post('/login', authLimiter, async (req, res) => {
    const { email, password } = req.body;
    const login = String(email || '').trim();
    try {
        if (!login || !password) return res.status(400).json({ error: 'Email/usuario e senha sao obrigatorios.' });
        const selectedColumns = await buildUsersSelectColumns('role', 'permission');
        const selectedColumnSql = safeColumnList(selectedColumns);
        const [rows] = await pool.query('SELECT password, ' + selectedColumnSql + ' FROM users WHERE email = ? OR name = ? LIMIT 1', [login, login]);
        
        if (rows.length === 0 || !rows[0].password) {
            return res.status(401).json({ error: 'Credenciais invalidas' });
        }

        let isPasswordCorrect = false;
        try {
            isPasswordCorrect = await bcrypt.compare(password, rows[0].password);
        } catch (bcryptErr) {
            // Se o hash no banco estiver nulo, vazio ou inválido, apenas falha a validação
            isPasswordCorrect = false;
        }

        if (!isPasswordCorrect) return res.status(401).json({ error: 'Credenciais invalidas' });

        const user = normalizeUserRow(rows[0]);
        const token = jwt.sign({ id: user.id, email: user.email, role: user.role, permission: user.permission }, JWT_SECRET, { expiresIn: '12h' });

        await createAuditLog(pool, {
            userId: user.id,
            userName: user.name,
            action: 'USER_LOGIN',
            description: `Usuário "${user.name}" realizou login no sistema.`
        });

        res.json({ user, token });
    } catch (err) { res.status(500).json({ error: 'Erro interno no servidor.' }); }
});

router.post('/recover', authLimiter, async (req, res) => {
    // Recuperação automática desativada por segurança.
    // Para redefinir senhas, o administrador MASTER deve usar o painel de Usuários em Ajustes.
    return res.status(403).json({
        error: 'Recuperacao automatica desativada por seguranca. Procure um administrador do sistema.'
    });
});

router.delete('/users/:id', authenticateToken, requireMaster, async (req, res) => {
    try {
        const [userRows] = await pool.query('SELECT name FROM users WHERE id = ? LIMIT 1', [req.params.id]);
        const userNameDeleted = userRows.length > 0 ? userRows[0].name : `ID ${req.params.id}`;

        await pool.query('DELETE FROM users WHERE id = ?', [req.params.id]);

        await createAuditLog(pool, {
            userId: req.user?.id,
            userName: req.user?.name,
            action: 'USER_DELETE',
            description: `Administrador Full excluiu o usuário "${userNameDeleted}"`
        });

        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: 'Erro interno no servidor ao excluir usuário.' }); }
});

router.get('/audit-logs', authenticateToken, requireMaster, async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: 'Erro interno ao carregar logs de auditoria.' }); }
});

router.post('/logout', authenticateToken, async (req, res) => {
    try {
        await createAuditLog(pool, {
            userId: req.user?.id,
            userName: req.user?.name,
            action: 'USER_LOGOUT',
            description: `Usuário "${req.user?.name}" deslogou do sistema.`
        });
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: 'Erro interno ao registrar saída.' }); }
});

export default router;
