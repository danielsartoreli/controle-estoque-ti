/**
 * Schemas de validação Zod para as rotas da API.
 * Garante que os dados recebidos estão no formato correto antes de chegarem ao banco.
 */
import { z } from 'zod';

// Helper para strings opcionais que permitem null/undefined
const optionalString = (maxLen = 255) =>
    z.string().max(maxLen).optional().nullable();

const optionalDecimal = () =>
    z.preprocess(
        (val) => (val === '' || val === null || val === undefined ? null : Number(val)),
        z.number().finite().nullable().optional()
    );

const optionalDate = () =>
    z.preprocess(
        (val) => (val === '' || val === null || val === undefined ? null : val),
        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD').nullable().optional()
    );

// Schema para criação/edição de um Asset
export const assetSchema = z.object({
    assetTag:            optionalString(50),
    name:                z.string().min(1, 'Nome é obrigatório').max(255),
    serialNumber:        optionalString(100),
    imei:                optionalString(100),
    category:            optionalString(100),
    model:               optionalString(255),
    observations:        z.string().max(5000).optional().nullable(),
    department:          optionalString(100),
    assignedUser:        optionalString(255),
    assignedEmail:       z.string().email('E-mail inválido').optional().nullable().or(z.literal('')),
    status:              z.enum(['EM_USO', 'ESTOQUE', 'MANUTENCAO', 'BAIXADO']).optional(),
    imageUrl:            optionalString(512),
    purchasePrice:       optionalDecimal(),
    purchaseDate:        optionalDate(),
    depreciationMonths:  z.preprocess(
        (val) => (val === '' || val === null || val === undefined ? null : Number(val)),
        z.number().int().min(0).max(600).nullable().optional()
    ),
    warrantyExpiration:  optionalDate(),
    ram:                 optionalString(100),
    storage:             optionalString(100),
    invoice_number:      optionalString(100),
    invoice_total:       optionalDecimal(),
    invoice_xml:         z.string().max(50000).optional().nullable(),
    invoice_file_url:    optionalString(512),
});

// Schema para criação de um Comodato
export const comodatoSchema = z.object({
    assetId:          z.number().int().positive('assetId deve ser um número positivo'),
    assetName:        z.string().min(1).max(255),
    assetTag:         optionalString(50),
    employeeName:     z.string().min(2).max(255),
    employeeDocument: z.string().max(30).optional().nullable(),
    employeeRg:       optionalString(100),
    employeeRole:     optionalString(100),
    date:             z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD'),
    status:           z.enum(['active', 'returned']).optional(),
});

// Schema para criação de um Transfer
export const transferSchema = z.object({
    assetId:       z.number().int().positive().optional(),
    assetName:     z.string().max(255).optional(),
    assetTag:      optionalString(50),
    assets:        z.array(z.object({
        assetId:   z.number().int().positive(),
        assetName: z.string().max(255),
        assetTag:  optionalString(50),
    })).optional(),
    departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD'),
    destination:   z.string().min(1).max(255),
    responsible:   z.string().min(2).max(255),
    notes:         z.string().max(2000).optional().nullable(),
});

// Middleware de validação genérico para ser reutilizado nas rotas
export const validate = (schema) => (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
        const errors = result.error.errors.map((e) => `${e.path.join('.')}: ${e.message}`);
        return res.status(422).json({
            error: 'Dados inválidos na requisição.',
            details: errors,
        });
    }
    req.body = result.data; // usa os dados validados/parseados
    next();
};
