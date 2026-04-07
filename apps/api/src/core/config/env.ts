import { config } from 'dotenv';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

const candidateEnvPaths = [
  resolve(process.cwd(), '.env'),
  resolve(process.cwd(), '../../.env'),
  resolve(process.cwd(), '../../../.env'),
];

for (const envPath of candidateEnvPaths) {
  if (existsSync(envPath)) {
    config({ path: envPath });
    break;
  }
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  JWT_SECRET: z.string().min(20),
  JWT_EXPIRES_IN: z.string().default('1d'),
  WEB_URL: z.string().url().default('http://localhost:3000'),
  ALERT_COOLDOWN_SECONDS: z.coerce.number().int().min(0).default(300),
  DEFAULT_CHECK_INTERVAL_SECONDS: z.coerce.number().int().min(15).default(60),
  WORKER_REGION: z.string().default('us-west-1'),
});

export const env = envSchema.parse(process.env);
