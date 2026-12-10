import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { loadEnv, type GatewayEnv } from './config/env.js';
import { correlationIdMiddleware } from './middleware/correlationId.js';
import { createApiRateLimiter } from './middleware/rateLimit.js';
import {
  createDefaultHealthDeps,
  createHealthRouter,
  type HealthCheckerDeps,
} from './routes/health.js';
import { createDjangoProxy } from './routes/proxy.js';
import { logger } from './utils/logger.js';

export interface CreateAppOptions {
  env?: GatewayEnv;
  healthDeps?: HealthCheckerDeps;
}

export function createApp(options: CreateAppOptions = {}) {
  const env = options.env ?? loadEnv();
  const healthDeps = options.healthDeps ?? createDefaultHealthDeps();
  const allowedOrigins = env.CORS_ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(correlationIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    }),
  );

  // Structured operational request logging (headers redacted by Pino config)
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (env.NODE_ENV !== 'test') {
        logger.info(
          {
            correlationId: res.locals.correlationId,
            method: req.method,
            path: req.originalUrl,
            statusCode: res.statusCode,
            durationMs: Date.now() - start,
          },
          'gateway_request',
        );
      }
    });
    next();
  });

  app.use(createApiRateLimiter(env));
  app.use(createHealthRouter(env, healthDeps));

  // Proxy /api/** and /ws/** directly without global JSON body parsing so
  // /api/v1/webhooks/stripe/ retains exact unparsed bytes for signature checks.
  const djangoProxy = createDjangoProxy(env);
  app.use(djangoProxy);

  return { app, djangoProxy };
}
