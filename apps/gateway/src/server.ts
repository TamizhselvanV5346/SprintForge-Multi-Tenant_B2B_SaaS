import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { logger } from './utils/logger.js';

const env = loadEnv();
const { app, djangoProxy } = createApp({ env });

const server = app.listen(env.GATEWAY_PORT, () => {
  logger.info({ port: env.GATEWAY_PORT, apiUrl: env.DJANGO_API_URL }, 'SprintForge gateway listening');
});

server.on('upgrade', djangoProxy.upgrade);

function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down gateway');
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
