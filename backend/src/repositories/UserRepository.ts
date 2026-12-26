import pool from '../db.js';

export const DEFAULT_USER_ROLE = 'Usuario';
export const DEFAULT_USER_PERMISSION = 'COMMON';
export const DEFAULT_USER_AVATAR = null;
const SQL_IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

const safeIdentifier = (value: string): string => {
    if (!SQL_IDENTIFIER_PATTERN.test(value)) throw new Error(`Invalid SQL identifier: ${value}`);
    return value;
};

const safeColumnList = (columns: string[]): string => columns.map(safeIdentifier).join(', ');

const safeUpdateList = (updates: string[]): string => updates.map((update) => {
    const match = update.match(/^([A-Za-z_][A-Za-z0-9_]*) = \?$/);
    if (!match) throw new Error('Invalid SQL update expression.');
    return safeIdentifier(match[1]) + ' = ?';
}).join(', ');

let usersTableColumnsPromise: Promise<Set<string>> | null = null;

export class UserRepository {
    async getTableColumns(): Promise<Set<string>> {
        if (!usersTableColumnsPromise) {
            usersTableColumnsPromise = pool
                .getTableColumns('users')
                .then((columns: string[]) => new Set(columns))
                .catch((error: any) => {
                    usersTableColumnsPromise = null;
                    throw error;
                });
        }
        return usersTableColumnsPromise;
    }

    async buildSelectColumns(...optionalColumns: string[]): Promise<string[]> {
        const availableColumns = await this.getTableColumns();
        const columns = ['id', 'name', 'email'];
        for (const column of optionalColumns) {
            if (availableColumns.has(column)) columns.push(column);
        }
        return columns;
    }

    getRoleForPermission(permission: string): string {
        if (permission === 'MASTER') return 'Administrador Full';
        if (permission === 'ADMIN') return 'Administrator';
        return DEFAULT_USER_ROLE;
    }

    async buildInsertPayload({ name, email, password, permission }: any): Promise<{ columns: string[], values: any[] }> {
        const availableColumns = await this.getTableColumns();
        const columns = ['name', 'email', 'password'];
        const values = [name, email, password];

        if (availableColumns.has('role')) { columns.push('role'); values.push(this.getRoleForPermission(permission)); }
        if (availableColumns.has('permission')) { columns.push('permission'); values.push(permission); }
        if (availableColumns.has('avatarUrl')) { columns.push('avatarUrl'); values.push(DEFAULT_USER_AVATAR); }
        if (availableColumns.has('active')) { columns.push('active'); values.push(1); }

        return { columns, values };
    }

    async getOrderByClause(): Promise<string> {
        const availableColumns = await this.getTableColumns();
        return availableColumns.has('created_at') ? ' ORDER BY created_at DESC, name ASC' : ' ORDER BY name ASC';
    }

    async findAll() {
        const selectedColumns = await this.buildSelectColumns('role', 'avatarUrl', 'permission', 'created_at', 'active');
        const orderByClause = await this.getOrderByClause();
        const columns = safeColumnList(selectedColumns);
        const [rows] = await pool.query('SELECT ' + columns + ' FROM users' + orderByClause);
        return rows as any[];
    }

    async findById(id: string) {
        const selectedColumns = await this.buildSelectColumns('role', 'avatarUrl', 'permission', 'created_at', 'active');
        const columns = safeColumnList(selectedColumns);
        const [rows] = await pool.query('SELECT ' + columns + ' FROM users WHERE id = ? LIMIT 1', [id]);
        return rows[0];
    }

    async findByNameOrEmail(name: string, email: string) {
        const [rows] = await pool.query('SELECT id FROM users WHERE LOWER(name) = LOWER(?) OR LOWER(email) = LOWER(?) LIMIT 1', [name, email]);
        return rows as any[];
    }
    
    async findByNameOrEmailExcludeId(name: string, email: string, excludeId: string) {
        const [rows] = await pool.query('SELECT id FROM users WHERE (LOWER(name) = LOWER(?) OR LOWER(email) = LOWER(?)) AND id <> ? LIMIT 1', [name, email, excludeId]);
        return rows as any[];
    }

    async findByName(name: string) {
        const [rows] = await pool.query('SELECT id FROM users WHERE LOWER(name) = LOWER(?) LIMIT 1', [name]);
        return rows as any[];
    }

    async findByLogin(login: string) {
        const selectedColumns = await this.buildSelectColumns('role', 'permission');
        const columns = safeColumnList(selectedColumns);
        const [rows] = await pool.query('SELECT password, ' + columns + ' FROM users WHERE email = ? OR name = ? LIMIT 1', [login, login]);
        return rows[0];
    }

    async getActiveStatus(id: string) {
        const [rows] = await pool.query('SELECT active FROM users WHERE id = ? LIMIT 1', [id]) as any[];
        return rows.length > 0 ? (rows[0].active ? 1 : 0) : 1;
    }

    async create(userData: any) {
        const { columns, values } = await this.buildInsertPayload(userData);
        const placeholders = columns.map(() => '?').join(', ');
        const safeColumns = safeColumnList(columns);
        const [result] = await pool.query('INSERT INTO users (' + safeColumns + ') VALUES (' + placeholders + ')', values) as any[];
        return result.insertId;
    }

    async update(id: string, updates: string[], values: any[]) {
        await pool.query('UPDATE users SET ' + safeUpdateList(updates) + ' WHERE id = ?', values);
    }

    async delete(id: string) {
        const [rows] = await pool.query('SELECT name FROM users WHERE id = ? LIMIT 1', [id]) as any[];
        const name = rows.length > 0 ? rows[0].name : `ID ${id}`;
        await pool.query('DELETE FROM users WHERE id = ?', [id]);
        return name;
    }

    async getAuditLogs() {
        const [rows] = await pool.query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100');
        return rows;
    }
}
