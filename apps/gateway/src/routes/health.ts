import { Router } from 'express';
import type { GatewayEnv } from '../config/env.js';

export interface HealthCheckerDeps {
  checkGatewayDb: () => Promise<{ status: 'ok' | 'unavailable'; detail?: string }>;
  checkUpstreamApi: (apiUrl: string, correlationId: string) => Promise<Record<string, unknown>>;
}

export function createDefaultHealthDeps(): HealthCheckerDeps {
  return {
    async checkGatewayDb() {
      try {
        const { PrismaClient } = await import('@prisma/client');
        const prisma = new PrismaClient();
        try {
          await prisma.$queryRaw`SELECT 1`;
          return { status: 'ok' };
        } finally {
          await prisma.$disconnect();
        }
      } catch {
        return { status: 'unavailable', detail: 'Gateway database unreachable' };
      }
    },
    async checkUpstreamApi(apiUrl: string, correlationId: string) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2000);
      try {
        const res = await fetch(`${apiUrl}/api/v1/health/`, {
          headers: { 'X-Correlation-ID': correlationId },
          signal: controller.signal,
        });
        return (await res.json()) as Record<string, unknown>;
      } catch {
        return { status: 'unavailable', detail: 'Django API unreachable' };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export function createHealthRouter(env: GatewayEnv, deps: HealthCheckerDeps): Router {
  const router = Router();

  const handler = async (_req: Parameters<Router['get']>[1] extends (...args: infer A) => unknown ? A[0] : never, res: Parameters<Router['get']>[1] extends (...args: infer A) => unknown ? A[1] : never) => {
    const correlationId = String(res.locals.correlationId ?? 'unknown');
    const [gatewayDb, upstreamApi] = await Promise.all([
      deps.checkGatewayDb(),
      deps.checkUpstreamApi(env.DJANGO_API_URL, correlationId),
    ]);

    const upstreamStatus = typeof upstreamApi.status === 'string' ? upstreamApi.status : 'unavailable';
    const allHealthy = gatewayDb.status === 'ok' && upstreamStatus === 'ok';

    res.status(allHealthy ? 200 : 503).json({
      status: allHealthy ? 'ok' : 'degraded',
      service: 'sprintforge-gateway',
      correlation_id: correlationId,
      timestamp: new Date().toISOString(),
      gateway_db: gatewayDb,
      upstream_api: upstreamApi,
    });
  };

  router.get('/health', handler);
  router.get('/api/v1/health', handler);

  return router;
}
