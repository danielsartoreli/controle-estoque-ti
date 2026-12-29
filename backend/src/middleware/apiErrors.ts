import { randomUUID } from 'node:crypto';
import type { ErrorRequestHandler, RequestHandler, Response } from 'express';

export class CorsOriginError extends Error {}

export const requestIdMiddleware: RequestHandler = (_req, res, next) => {
  const requestId = randomUUID();
  res.locals.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
};

// Registre apenas eventos definidos pelo código e um ID gerado pelo servidor.
// Nunca registre o objeto Error, corpo, parâmetros, cabeçalhos ou respostas externas.
export function logApiFailure(res: Response, operation: string): void {
  console.error(JSON.stringify({
    event: 'api_failure',
    operation,
    requestId: res.locals.requestId
  }));
}

export const apiErrorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (res.headersSent) {
    // Não tente escrever uma segunda resposta nem encaminhe o erro original.
    logApiFailure(res, 'erro_apos_envio');
    res.destroy();
    return;
  }

  if (error instanceof CorsOriginError) {
    return res.status(403).json({ success: false, message: 'Origem não permitida.' });
  }

  // body-parser pode incluir o corpo original e detalhes do parser no erro.
  // Reconheça somente tipos conhecidos; nunca repasse error.message ou error.body.
  if (error?.type === 'entity.parse.failed' && error.status === 400) {
    return res.status(400).json({ success: false, message: 'Corpo da requisição inválido.' });
  }
  if (error?.type === 'entity.too.large' && error.status === 413) {
    return res.status(413).json({ success: false, message: 'Corpo da requisição excede o limite permitido.' });
  }
  if ((error?.type === 'encoding.unsupported' || error?.type === 'charset.unsupported') && error.status === 415) {
    return res.status(415).json({ success: false, message: 'Codificação da requisição não suportada.' });
  }
  if (error?.type === 'parameters.too.many' && error.status === 413) {
    return res.status(413).json({ success: false, message: 'Quantidade de parâmetros excede o limite permitido.' });
  }

  logApiFailure(res, 'erro_nao_tratado');
  res.status(500).json({ success: false, message: 'Erro interno no servidor.' });
};
