import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export const CORRELATION_HEADER = 'x-correlation-id';

export function correlationIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const incoming = req.header(CORRELATION_HEADER);
  const correlationId =
    incoming && incoming.trim().length > 0
      ? incoming.trim().slice(0, 64)
      : `req_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

  req.headers[CORRELATION_HEADER] = correlationId;
  res.locals.correlationId = correlationId;
  res.setHeader('X-Correlation-ID', correlationId);
  next();
}
