import http from 'node:http';
import type { Request } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import type { GatewayEnv } from '../config/env.js';
import { logger } from '../utils/logger.js';

export function createDjangoProxy(env: GatewayEnv) {
  return createProxyMiddleware<Request>({
    target: env.DJANGO_API_URL,
    changeOrigin: true,
    ws: true,
    pathFilter: ['/api/**', '/ws/**'],
    on: {
      proxyReq(proxyReq, req) {
        const correlationId = req.headers['x-correlation-id'];
        if (typeof correlationId === 'string') {
          proxyReq.setHeader('X-Correlation-ID', correlationId);
        }
      },
      error(err, req, res) {
        logger.error({ err, path: req.url }, 'Upstream proxy error');
        if (res instanceof http.ServerResponse && !res.headersSent) {
          res.writeHead(502, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              error: {
                code: 'ERR_UPSTREAM_UNAVAILABLE',
                message: 'Core API service is temporarily unavailable.',
                correlation_id: req.headers['x-correlation-id'],
              },
            }),
          );
        }
      },
    },
  });
}
