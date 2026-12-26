// @ts-nocheck
import mysql from 'mysql2/promise';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config({ path: '../.env' });

const { Pool: PostgresPool } = pg;

const IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
const POSTGRES_PROTOCOLS = new Set(['postgres:', 'postgresql:']);
const MYSQL_PROTOCOLS = new Set(['mysql:', 'mysqls:']);
const POSTGRES_COLUMN_NAME_MAP = {
    avatarurl: 'avatarUrl',
    assettag: 'assetTag',
    serialnumber: 'serialNumber',
    assigneduser: 'assignedUser',
    assignedemail: 'assignedEmail',
    imageurl: 'imageUrl',
    purchaseprice: 'purchasePrice',
    purchasedate: 'purchaseDate',
    warrantyexpiration: 'warrantyExpiration',
    assetid: 'assetId',
    assetname: 'assetName',
    employeename: 'employeeName',
    employeedocument: 'employeeDocument',
    departuredate: 'departureDate',
    returndate: 'returnDate',
    depreciationmonths: 'depreciationMonths',
    fileurl: 'fileUrl',
    file_url: 'fileUrl'
};

const databaseUrl =
    process.env.SUPABASE_DB_URL ||
    process.env.SUPABASE_DATABASE_URL ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.MYSQL_URL;

const explicitClient = String(process.env.DB_CLIENT || '').trim().toLowerCase();
const parsedDatabaseUrl = databaseUrl ? new URL(databaseUrl) : null;

const detectDialect = () => {
    if (explicitClient === 'postgres' || explicitClient === 'postgresql' || explicitClient === 'supabase') {
        return 'postgres';
    }

    if (explicitClient === 'mysql') {
        return 'mysql';
    }

    if (parsedDatabaseUrl && POSTGRES_PROTOCOLS.has(parsedDatabaseUrl.protocol)) {
        return 'postgres';
    }

    if (parsedDatabaseUrl && MYSQL_PROTOCOLS.has(parsedDatabaseUrl.protocol)) {
        return 'mysql';
    }

    if (process.env.PGHOST || process.env.PGUSER || process.env.PGDATABASE) {
        return 'postgres';
    }

    return 'mysql';
};

const dialect = detectDialect();

const assertSafeIdentifier = (value) => {
    if (!IDENTIFIER_PATTERN.test(value)) {
        throw new Error(`Invalid SQL identifier: ${value}`);
    }

    return value;
};

const getStatementType = (sql) => {
    const trimmed = sql.trim().replace(/;$/, '');
    const match = trimmed.match(/^([A-Za-z]+)/);
    return match ? match[1].toUpperCase() : 'UNKNOWN';
};

const translatePlaceholdersForPostgres = (sql, params = []) => {
    let paramIndex = 0;
    const values = [];
    const text = sql.replace(/\?/g, () => {
        const param = params[paramIndex++];

        if (Array.isArray(param)) {
            if (param.length === 0) {
                return 'NULL';
            }

            return param.map((item) => {
                values.push(item);
                return `$${values.length}`;
            }).join(', ');
        }

        values.push(param);
        return `$${values.length}`;
    });

    return { text, values };
};

const maybeAppendReturningId = (sql) => {
    const trimmed = sql.trim().replace(/;$/, '');

    if (getStatementType(trimmed) === 'INSERT' && !/\bRETURNING\b/i.test(trimmed)) {
        return `${trimmed} RETURNING id`;
    }

    return trimmed;
};

const normalizePostgresError = (error) => {
    if (error?.code === '23505') {
        error.code = 'ER_DUP_ENTRY';
    }

    return error;
};

const normalizePostgresColumnName = (columnName) =>
    POSTGRES_COLUMN_NAME_MAP[columnName] || columnName;

const normalizePostgresRow = (row) => Object.fromEntries(
    Object.entries(row).map(([key, value]) => [normalizePostgresColumnName(key), value])
);

const normalizePostgresResult = (sql, result) => {
    const statementType = getStatementType(sql);

    if (statementType === 'SELECT' || statementType === 'WITH') {
        return [result.rows.map(normalizePostgresRow)];
    }

    return [{
        affectedRows: result.rowCount ?? 0,
        insertId: statementType === 'INSERT' ? (result.rows?.[0]?.id ?? null) : null,
        rows: (result.rows ?? []).map(normalizePostgresRow)
    }];
};

const executePostgresQuery = async (executor, sql, params = []) => {
    const preparedSql = maybeAppendReturningId(sql);
    const { text, values } = translatePlaceholdersForPostgres(preparedSql, params);

    try {
        const result = await executor.query(text, values);
        return normalizePostgresResult(preparedSql, result);
    } catch (error) {
        throw normalizePostgresError(error);
    }
};

const createMysqlClient = () => {
    const useSsl =
        process.env.DB_SSL === 'true' ||
        process.env.MYSQL_SSL === 'true';
    const rejectUnauthorized = process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false';

    const poolConfig = {
        host: process.env.DB_HOST || process.env.MYSQLHOST || 'db',
        port: Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306),
        user: process.env.DB_USER || process.env.MYSQLUSER || 'inventory_user',
        password: process.env.DB_PASSWORD || process.env.MYSQLPASSWORD,
        database: process.env.DB_NAME || process.env.MYSQLDATABASE || 'inventory_db',
        ssl: useSsl ? { rejectUnauthorized } : undefined,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        connectTimeout: 10000
    };

    if (parsedDatabaseUrl && MYSQL_PROTOCOLS.has(parsedDatabaseUrl.protocol)) {
        poolConfig.host = parsedDatabaseUrl.hostname;
        poolConfig.port = Number(parsedDatabaseUrl.port || 3306);
        poolConfig.user = decodeURIComponent(parsedDatabaseUrl.username);
        poolConfig.password = decodeURIComponent(parsedDatabaseUrl.password);
        poolConfig.database = parsedDatabaseUrl.pathname.replace(/^\//, '');
        poolConfig.ssl = parsedDatabaseUrl.protocol === 'mysqls:' || useSsl
            ? { rejectUnauthorized }
            : undefined;
    }

    const mysqlPool = mysql.createPool(poolConfig);

    return {
        dialect: 'mysql',
        query: (sql, params = []) => mysqlPool.query(sql, params),
        getConnection: () => mysqlPool.getConnection(),
        getTableColumns: async (tableName) => {
            const safeTableName = assertSafeIdentifier(tableName);
            const [rows] = await mysqlPool.query(`SHOW COLUMNS FROM \`${safeTableName}\``);
            return rows.map((row) => row.Field);
        }
    };
};

const createPostgresClient = () => {
    const sslDisabled =
        process.env.DB_SSL === 'false' ||
        process.env.PGSSLMODE === 'disable' ||
        parsedDatabaseUrl?.searchParams.get('sslmode') === 'disable';

    const poolConfig = parsedDatabaseUrl && POSTGRES_PROTOCOLS.has(parsedDatabaseUrl.protocol)
        ? { connectionString: databaseUrl }
        : {
            host: process.env.PGHOST || process.env.DB_HOST,
            port: Number(process.env.PGPORT || process.env.DB_PORT || 5432),
            user: process.env.PGUSER || process.env.DB_USER,
            password: process.env.PGPASSWORD || process.env.DB_PASSWORD,
            database: process.env.PGDATABASE || process.env.DB_NAME || 'postgres'
        };

    if (!sslDisabled) {
        poolConfig.ssl = { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' };
    }

    const postgresPool = new PostgresPool(poolConfig);

    return {
        dialect: 'postgres',
        query: (sql, params = []) => executePostgresQuery(postgresPool, sql, params),
        getConnection: async () => {
            const client = await postgresPool.connect();

            return {
                query: (sql, params = []) => executePostgresQuery(client, sql, params),
                beginTransaction: () => client.query('BEGIN'),
                commit: () => client.query('COMMIT'),
                rollback: () => client.query('ROLLBACK'),
                release: () => client.release()
            };
        },
        getTableColumns: async (tableName) => {
            const safeTableName = assertSafeIdentifier(tableName);
            const [rows] = await executePostgresQuery(
                postgresPool,
                `
                    SELECT column_name
                    FROM information_schema.columns
                    WHERE table_schema = current_schema()
                      AND table_name = ?
                    ORDER BY ordinal_position
                `,
                [safeTableName]
            );
            return rows.map((row) => normalizePostgresColumnName(row.column_name));
        }
    };
};

const pool = dialect === 'postgres'
    ? createPostgresClient()
    : createMysqlClient();

export default pool;
