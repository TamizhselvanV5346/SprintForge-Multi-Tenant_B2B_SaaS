import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  GATEWAY_PORT: z.coerce.number().int().positive().default(4000),
  DJANGO_API_URL: z.string().url().default('http://localhost:8000'),
  CORS_ALLOWED_ORIGINS: z.string().default('http://localhost:5173,http://localhost:4000'),
  DATABASE_URL_GATEWAY: z
    .string()
    .default('postgresql://sprintforge_gateway_user:local@localhost:5432/sprintforge?schema=gateway'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(200),
});

export type GatewayEnv = z.infer<typeof envSchema>;

export function loadEnv(overrides: Partial<Record<string, string>> = {}): GatewayEnv {
  return envSchema.parse({
    ...process.env,
    ...overrides,
  });
}
