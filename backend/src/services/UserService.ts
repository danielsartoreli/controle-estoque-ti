import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { UserRepository, DEFAULT_USER_ROLE, DEFAULT_USER_PERMISSION, DEFAULT_USER_AVATAR } from '../repositories/UserRepository.js';
import { createAuditLog } from '../utils/auditLogger.js';
import { formatName } from '../utils/formatters.js';
import pool from '../db.js';
import { getJwtSecret } from '../config/security.js';

const BCRYPT_SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS || 12);
const JWT_SECRET = getJwtSecret();
const ALLOWED_USER_PERMISSIONS = new Set(['MASTER', 'ADMIN', 'COMMON']);

export class UserService {
    private userRepository: UserRepository;

    constructor() {
        this.userRepository = new UserRepository();
    }

    private normalizeTextField(value: any): string {
        return String(value || '').trim();
    }

    private normalizeUserRow(row: any) {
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
    }

    async getAllUsers() {
        const rows = await this.userRepository.findAll();
        return rows.map(this.normalizeUserRow);
    }

    async createUser(data: any, userContext: any) {
        const name = formatName(this.normalizeTextField(data?.name));
        let email = this.normalizeTextField(data?.email).toLowerCase();
        const password = this.normalizeTextField(data?.password);
        const permission = this.normalizeTextField(data?.permission).toUpperCase() || DEFAULT_USER_PERMISSION;

        if (!email) {
            email = `no-email-${crypto.randomBytes(4).toString('hex')}@local.com`;
        }

        if (!name || !password) throw new Error('MISSING_FIELDS');
        if (!ALLOWED_USER_PERMISSIONS.has(permission)) throw new Error('INVALID_PERMISSION');
        if (password.length < 8) throw new Error('PASSWORD_TOO_SHORT');

        const existingUsers = await this.userRepository.findByNameOrEmail(name, email);
        if (existingUsers.length > 0) throw new Error('DUPLICATE_USER');

        const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
        
        const insertId = await this.userRepository.create({ name, email, password: hashedPassword, permission });
        const userRow = await this.userRepository.findById(insertId);
        const user = userRow ? this.normalizeUserRow(userRow) : this.normalizeUserRow({ 
            id: insertId, name, email, role: this.userRepository.getRoleForPermission(permission), 
            permission, avatarUrl: DEFAULT_USER_AVATAR, created_at: null, active: 1 
        });

        await createAuditLog(pool, {
            userId: userContext?.id,
            userName: userContext?.name,
            action: 'USER_CREATE',
            description: `Administrador Full criou o usuário "${name}" com permissão "${permission}"`
        });

        return user;
    }

    async updateUser(id: string, data: any, userContext: any) {
        const name = formatName(this.normalizeTextField(data?.name));
        let email = this.normalizeTextField(data?.email).toLowerCase();
        const password = this.normalizeTextField(data?.password);
        const permission = this.normalizeTextField(data?.permission).toUpperCase() || DEFAULT_USER_PERMISSION;
        const active = data?.active !== undefined ? (data.active ? 1 : 0) : 1;

        if (!email) {
            email = `no-email-${crypto.randomBytes(4).toString('hex')}@local.com`;
        }

        if (!name) throw new Error('MISSING_NAME');
        if (!ALLOWED_USER_PERMISSIONS.has(permission)) throw new Error('INVALID_PERMISSION');
        if (password && password.length < 8) throw new Error('PASSWORD_TOO_SHORT');

        const existingUsers = await this.userRepository.findByNameOrEmailExcludeId(name, email, id);
        if (existingUsers.length > 0) throw new Error('DUPLICATE_USER');

        const oldActive = await this.userRepository.getActiveStatus(id);

        const updates = ['name = ?', 'email = ?', 'permission = ?', 'active = ?'];
        const values = [name, email, permission, active];
        
        if (password) {
            const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
            updates.push('password = ?');
            values.push(hashedPassword);
        }
        values.push(id);

        await this.userRepository.update(id, updates, values);

        const userRow = await this.userRepository.findById(id);

        if (oldActive !== active) {
            await createAuditLog(pool, {
                userId: userContext?.id,
                userName: userContext?.name,
                action: active ? 'USER_ACTIVATE' : 'USER_SUSPEND',
                description: active
                    ? `Administrador Full reativou o acesso do usuário "${name}"`
                    : `Administrador Full bloqueou/suspendeu o acesso do usuário "${name}" (Derrubado em tempo real)`
            });
        }
        
        await createAuditLog(pool, {
            userId: userContext?.id,
            userName: userContext?.name,
            action: 'USER_UPDATE',
            description: `Administrador Full alterou os dados do usuário "${name}" (Permissão: ${permission})`
        });

        return this.normalizeUserRow(userRow);
    }

    async register(data: any) {
        const name = formatName(this.normalizeTextField(data?.name));
        const password = this.normalizeTextField(data?.password);
        const permission = 'COMMON';

        const nameRegex = /^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF]{2,}(?: [A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF]{2,})+$/;
        if (!nameRegex.test(name)) throw new Error('INVALID_NAME_FORMAT');

        const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
        if (!password || !passwordRegex.test(password)) throw new Error('INVALID_PASSWORD_FORMAT');

        const email = `no-email-${crypto.randomBytes(4).toString('hex')}@local.com`;

        const existingUsers = await this.userRepository.findByName(name);
        if (existingUsers.length > 0) throw new Error('DUPLICATE_NAME');

        const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
        
        await this.userRepository.create({ name, email, password: hashedPassword, permission });

        await createAuditLog(pool, {
            userId: null,
            userName: 'Sistema/Público',
            action: 'USER_REGISTER',
            description: `Novo cadastro autônomo realizado pelo usuário "${name}"`
        });

        return { success: true };
    }

    async login(data: any) {
        const { email, password } = data;
        const login = String(email || '').trim();

        if (!login || !password) throw new Error('MISSING_CREDENTIALS');

        const userRow = await this.userRepository.findByLogin(login);
        if (!userRow || !userRow.password) {
            throw new Error('INVALID_CREDENTIALS');
        }

        const isActive = await this.userRepository.getActiveStatus(userRow.id);
        if (!isActive) {
            throw new Error('INVALID_CREDENTIALS');
        }

        let isPasswordCorrect = false;
        try {
            isPasswordCorrect = await bcrypt.compare(password, userRow.password);
        } catch (bcryptErr) {
            isPasswordCorrect = false;
        }

        if (!isPasswordCorrect) throw new Error('INVALID_CREDENTIALS');

        const user = this.normalizeUserRow(userRow);
        const token = jwt.sign({ id: user.id, email: user.email, role: user.role, permission: user.permission }, JWT_SECRET, { expiresIn: '12h' });

        await createAuditLog(pool, {
            userId: user.id,
            userName: user.name,
            action: 'USER_LOGIN',
            description: `Usuário "${user.name}" realizou login no sistema.`
        });

        return { user, token };
    }

    async deleteUser(id: string, userContext: any) {
        if (String(userContext?.id || '') === String(id)) {
            throw new Error('CANNOT_DELETE_SELF');
        }
        const nameDeleted = await this.userRepository.delete(id);

        await createAuditLog(pool, {
            userId: userContext?.id,
            userName: userContext?.name,
            action: 'USER_DELETE',
            description: `Administrador Full excluiu o usuário "${nameDeleted}"`
        });

        return { success: true };
    }

    async getAuditLogs() {
        return await this.userRepository.getAuditLogs();
    }

    async logout(userContext: any) {
        await createAuditLog(pool, {
            userId: userContext?.id,
            userName: userContext?.name,
            action: 'USER_LOGOUT',
            description: `Usuário "${userContext?.name}" deslogou do sistema.`
        });
        return { success: true };
    }
}
