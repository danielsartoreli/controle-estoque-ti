import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import pool from './db.js';
import { initializeAuditTable, initializeUsersActiveColumn } from './utils/auditLogger.js';

dotenv.config({ path: '../.env' });

import userRoutes from './routes/userRoutes.js';
import assetRoutes from './routes/assetRoutes.js';
import transferRoutes from './routes/transferRoutes.js';
import comodatoRoutes from './routes/comodatoRoutes.js';
import systemRoutes from './routes/systemRoutes.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
});

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3001,http://localhost:5173,http://localhost:3004,http://localhost:8080')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Origem não permitida pelo CORS.'));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use('/api', rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Limite de requisições excedido. Tente novamente em instantes.' }
}));

const port = process.env.PORT || 3000;

initializeAuditTable(pool);
initializeUsersActiveColumn(pool);
app.use(express.json({ limit: '2mb' }));

app.use('/api', userRoutes);
app.use('/api', assetRoutes);
app.use('/api', transferRoutes);
app.use('/api', comodatoRoutes);
app.use('/api', systemRoutes);

app.listen(port, () => {
    console.log(`Backend running on port ${port}`);
});
