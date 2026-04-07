import type { Prisma, PrismaClient } from '@prisma/client';
import type { MonitorPayload } from '@uptime/shared';

function expectedStatusToColumns(payload: MonitorPayload): Pick<
  Prisma.MonitorUncheckedCreateInput,
  'expectedStatusMode' | 'expectedStatusCode' | 'expectedStatusMin' | 'expectedStatusMax'
> {
  if (payload.expectedStatus.mode === 'EXACT') {
    return {
      expectedStatusMode: 'EXACT',
      expectedStatusCode: payload.expectedStatus.exact ?? 200,
      expectedStatusMin: null,
      expectedStatusMax: null,
    };
  }

  return {
    expectedStatusMode: 'RANGE',
    expectedStatusCode: null,
    expectedStatusMin: payload.expectedStatus.min ?? 200,
    expectedStatusMax: payload.expectedStatus.max ?? 299,
  };
}

export async function createMonitor(
  prisma: PrismaClient,
  userId: string,
  payload: MonitorPayload,
): Promise<{ id: string; intervalSeconds: number }> {
  const created = await prisma.monitor.create({
    data: {
      userId,
      alertChannelId: payload.alertChannelId ?? null,
      name: payload.name,
      targetUrl: payload.targetUrl,
      method: payload.method,
      timeoutMs: payload.timeoutMs,
      intervalSeconds: payload.intervalSeconds,
      requestHeaders: payload.requestHeaders,
      requestBody: payload.requestBody,
      region: payload.region,
      failureThreshold: payload.failureThreshold,
      recoveryThreshold: payload.recoveryThreshold,
      degradedLatencyMs: payload.degradedLatencyMs,
      consecutiveDegradedThreshold: payload.consecutiveDegradedThreshold,
      ...expectedStatusToColumns(payload),
    },
    select: {
      id: true,
      intervalSeconds: true,
    },
  });

  return created;
}

export async function updateMonitor(
  prisma: PrismaClient,
  monitorId: string,
  userId: string,
  payload: MonitorPayload,
): Promise<{ id: string; intervalSeconds: number; isPaused: boolean }> {
  const updated = await prisma.monitor.updateMany({
    where: { id: monitorId, userId },
    data: {
      alertChannelId: payload.alertChannelId ?? null,
      name: payload.name,
      targetUrl: payload.targetUrl,
      method: payload.method,
      timeoutMs: payload.timeoutMs,
      intervalSeconds: payload.intervalSeconds,
      requestHeaders: payload.requestHeaders,
      requestBody: payload.requestBody,
      region: payload.region,
      failureThreshold: payload.failureThreshold,
      recoveryThreshold: payload.recoveryThreshold,
      degradedLatencyMs: payload.degradedLatencyMs,
      consecutiveDegradedThreshold: payload.consecutiveDegradedThreshold,
      ...expectedStatusToColumns(payload),
    },
  });

  if (updated.count === 0) {
    throw new Error('NOT_FOUND');
  }

  const monitor = await prisma.monitor.findUniqueOrThrow({
    where: { id: monitorId },
    select: { id: true, intervalSeconds: true, isPaused: true },
  });

  return monitor;
}
