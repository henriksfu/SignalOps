import { z } from 'zod';

export const httpMethodSchema = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);

export const expectedStatusSchema = z.object({
  mode: z.enum(['EXACT', 'RANGE']),
  exact: z.number().int().min(100).max(599).optional(),
  min: z.number().int().min(100).max(599).optional(),
  max: z.number().int().min(100).max(599).optional(),
});

export const monitorPayloadSchema = z.object({
  name: z.string().min(2).max(120),
  targetUrl: z.string().url(),
  method: httpMethodSchema.default('GET'),
  expectedStatus: expectedStatusSchema,
  timeoutMs: z.number().int().min(500).max(60000),
  intervalSeconds: z.number().int().min(15).max(3600),
  requestHeaders: z.record(z.string()).default({}),
  requestBody: z.string().max(10000).optional(),
  region: z.string().min(2).max(64).default('us-west-1'),
  alertChannelId: z.string().uuid().optional(),
  failureThreshold: z.number().int().min(1).max(20).default(3),
  recoveryThreshold: z.number().int().min(1).max(20).default(2),
  degradedLatencyMs: z.number().int().min(50).max(120000).default(2500),
  consecutiveDegradedThreshold: z.number().int().min(1).max(20).default(2),
});

export type MonitorPayload = z.infer<typeof monitorPayloadSchema>;
