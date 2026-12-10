import rateLimit from 'express-rate-limit';
import type { GatewayEnv } from '../config/env.js';

export function createApiRateLimiter(env: GatewayEnv) {
  return rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit: env.RATE_LIMIT_MAX_REQUESTS,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: {
        code: 'ERR_RATE_LIMITED',
        message: 'Too many requests. Please try again shortly.',
      },
    },
  });
}
