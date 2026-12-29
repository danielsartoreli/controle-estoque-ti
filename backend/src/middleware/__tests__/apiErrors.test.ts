// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { apiErrorHandler, requestIdMiddleware } from '../apiErrors';

const { userLookup, itemsLookup, itemDelete, transaction } = vi.hoisted(() => ({
  userLookup: vi.fn(),
  itemsLookup: vi.fn(),
  itemDelete: vi.fn(),
  transaction: vi.fn()
}));
vi.mock('@prisma/client', () => ({
  PrismaClient: class {
    user = { findUnique: userLookup };
    item = { findMany: itemsLookup, delete: itemDelete };
    $transaction = transaction;
  },
  Prisma: {
    PrismaClientKnownRequestError: class KnownError extends Error {
      constructor(message: string, public code: string) { super(message); }
    }
  }
}));

const secret = 'FAKE_SECRET_FOR_REGRESSION_TEST';
const detail = `SELECT * FROM users; /private/database ${secret}`;
let server: Server;
let origin: string;
let token: string;
let previousJwt: string | undefined;
let previousCors: string | undefined;
const log = vi.spyOn(console, 'error').mockImplementation(() => {});

beforeAll(async () => {
  previousJwt = process.env.JWT_SECRET;
  previousCors = process.env.CORS_ORIGIN;
  process.env.JWT_SECRET = 'isolated-test-jwt-secret-at-least-32-characters';
  process.env.CORS_ORIGIN = 'http://localhost:5173';
  const { default: jwt } = await import('jsonwebtoken');
  token = jwt.sign({ id: 'test-admin' }, process.env.JWT_SECRET);
  const { app } = await import('../../index');
  await new Promise<void>((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', resolve);
    server.once('error', reject);
  });
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

beforeEach(() => {
  log.mockClear();
  userLookup.mockReset().mockResolvedValue({ id: 'test-admin', role: 'admin', ativo: true });
  itemsLookup.mockReset().mockResolvedValue([]);
  itemDelete.mockReset();
  transaction.mockReset();
});

afterAll(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
  if (previousJwt === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = previousJwt;
  if (previousCors === undefined) delete process.env.CORS_ORIGIN; else process.env.CORS_ORIGIN = previousCors;
  log.mockRestore();
});

async function expectSafe(response: Response, status: number) {
  expect(response.status).toBe(status);
  expect(response.headers.get('content-type')).toContain('application/json');
  const body = await response.text();
  expect(body).not.toContain(secret);
  expect(body).not.toContain('SELECT');
  expect(body).not.toContain('/private/database');
  expect(body).not.toContain('stack');
  expect(JSON.parse(body).success).toBe(false);
  expect(response.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
  expect(JSON.stringify(log.mock.calls)).not.toContain(secret);
  expect(JSON.stringify(log.mock.calls)).not.toContain('SELECT');
}

describe('tratamento de erros na API real (dependências simuladas)', () => {
  it('mantém o health check funcionando', async () => {
    const r = await fetch(origin + '/api/health');
    expect(r.status).toBe(200);
    expect((await r.json()).status).toBe('ok');
  });
  it('rejeita JSON malformado sem reproduzir o corpo', async () => {
    await expectSafe(await fetch(origin + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: `{"password":"${secret}"`
    }), 400);
    expect(userLookup).not.toHaveBeenCalled();
  });
  it('rejeita corpo acima do limite antes de acessar o banco', async () => {
    await expectSafe(await fetch(origin + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: secret + 'x'.repeat(2 * 1024 * 1024) })
    }), 413);
    expect(userLookup).not.toHaveBeenCalled();
  });
  it('rejeita CORS não autorizado sem exibir stack', async () => {
    const r = await fetch(origin + '/api/health', { headers: { Origin: 'https://example.invalid' } });
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
    await expectSafe(r, 403);
  });
  it('retorna JSON 404 para rota inexistente', async () => {
    await expectSafe(await fetch(origin + '/api/unknown-route'), 404);
  });
  it('mantém proteção de autenticação', async () => {
    await expectSafe(await fetch(origin + '/api/inventory'), 401);
    expect(itemsLookup).not.toHaveBeenCalled();
  });
  it('não expõe detalhes de falha de banco no login', async () => {
    userLookup.mockRejectedValueOnce(new Error(detail));
    const r = await fetch(origin + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Request-Id': secret },
      body: JSON.stringify({ username: 'synthetic', password: 'fake-password' })
    });
    await expectSafe(r, 500);
    const event = JSON.parse(log.mock.calls[0][0] as string);
    expect(event.requestId).toBe(r.headers.get('x-request-id'));
    expect(event.requestId).not.toBe(secret);
    expect(event.event).toBe('api_failure');
  });
  it('falha fechada quando não pode verificar a sessão', async () => {
    userLookup.mockRejectedValueOnce(new Error(detail));
    await expectSafe(await fetch(origin + '/api/inventory', { headers: { Authorization: `Bearer ${token}` } }), 503);
    expect(itemsLookup).not.toHaveBeenCalled();
  });
  it('não expõe dados de falha do inventário', async () => {
    itemsLookup.mockRejectedValueOnce(new Error(detail));
    await expectSafe(await fetch(origin + '/api/inventory', { headers: { Authorization: `Bearer ${token}` } }), 500);
  });
  it('não confunde falha de banco com ativo inexistente', async () => {
    itemDelete.mockRejectedValueOnce(new Error(detail));
    await expectSafe(await fetch(origin + '/api/inventory/test-id', { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }), 500);
  });
  it('preserva 404 quando o ativo realmente não existe', async () => {
    const { Prisma } = await import('@prisma/client');
    const missing = Object.assign(new Prisma.PrismaClientKnownRequestError('não encontrado', { code: 'P2025', clientVersion: 'test' }), { code: 'P2025' });
    itemDelete.mockRejectedValueOnce(missing);
    await expectSafe(await fetch(origin + '/api/inventory/test-id', { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }), 404);
  });
  it('trata falha inesperada de transação como 500, não como erro de entrada', async () => {
    transaction.mockRejectedValueOnce(new Error(detail));
    await expectSafe(await fetch(origin + '/api/inventory/swap', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentItemId: 'old', newItemId: 'new' })
    }), 500);
  });
  it('preserva 400 para uma troca de equipamento inválida', async () => {
    await expectSafe(await fetch(origin + '/api/inventory/swap', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentItemId: 'same', newItemId: 'same' })
    }), 400);
    expect(transaction).not.toHaveBeenCalled();
  });
  it('oculta detalhes de exceções encaminhadas ao middleware central em desenvolvimento', async () => {
    const app = express();
    app.set('env', 'development');
    app.use(requestIdMiddleware);
    app.get('/', (_req, _res) => { throw new Error(detail); });
    app.use(apiErrorHandler);
    const isolated = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve, reject) => { isolated.once('listening', resolve); isolated.once('error', reject); });
    try {
      await expectSafe(await fetch(`http://127.0.0.1:${(isolated.address() as AddressInfo).port}/`), 500);
    } finally {
      await new Promise<void>((resolve) => isolated.close(() => resolve()));
    }
  });
});
