import type { Job } from 'bullmq';
import { PrismaClient } from '@prisma/client';
import { Redis } from 'ioredis';
import { evaluateTransition } from '@uptime/shared';
import { env } from '../runtime/env.js';
import { logger } from '../runtime/logger.js';
import { executeCheck } from '../services/check-executor.js';
import { sendDiscordAlert } from '../services/alert-service.js';

const prisma = new PrismaClient({
  log: ['warn', 'error'],
});

const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

redis.on('error', (error) => {
  logger.warn({ error }, 'Redis lock client unavailable');
});

async function acquireMonitorLock(monitorId: string): Promise<boolean> {
  const lockKey = `monitor:lock:${monitorId}`;
  const result = await redis.set(lockKey, '1', 'EX', 30, 'NX');
  return result === 'OK';
}

async function releaseMonitorLock(monitorId: string): Promise<void> {
  const lockKey = `monitor:lock:${monitorId}`;
  await redis.del(lockKey);
}

export async function processCheckMonitor(job: Job<{ monitorId: string }>): Promise<void> {
  const { monitorId } = job.data;

  const lockAcquired = await acquireMonitorLock(monitorId);
  if (!lockAcquired) {
    logger.warn({ monitorId }, 'Skipping check; lock is already held');
    return;
  }

  try {
    const monitor = await prisma.monitor.findUnique({
      where: { id: monitorId },
      include: { alertChannel: true },
    });

    if (!monitor || monitor.isPaused) {
      return;
    }

    const check = await executeCheck(monitor);

    const transition = evaluateTransition({
      currentStatus: monitor.status,
      isPaused: monitor.isPaused,
      responseStatus: check.responseStatus,
      latencyMs: check.latencyMs,
      errorReason: check.errorReason,
      meetsStatusExpectation: check.meetsStatusExpectation,
      timeoutMs: monitor.timeoutMs,
      degradedLatencyMs: monitor.degradedLatencyMs,
      failureThreshold: monitor.failureThreshold,
      recoveryThreshold: monitor.recoveryThreshold,
      consecutiveFailures: monitor.consecutiveFailures,
      consecutiveSuccesses: monitor.consecutiveSuccesses,
      consecutiveDegraded: monitor.consecutiveDegraded,
      consecutiveDegradedThreshold: monitor.consecutiveDegradedThreshold,
    });

    const checkResult = await prisma.monitorCheckResult.create({
      data: {
        monitorId,
        responseStatus: transition.status,
        latencyMs: transition.latencyMs,
        success: transition.success,
        outcome: transition.outcome,
        errorReason: transition.errorReason,
        errorCode: transition.errorCode,
        region: monitor.region ?? env.WORKER_REGION,
      },
    });

    const isHardFailure = transition.outcome === 'HARD_FAILURE';
    const isSuccess = transition.outcome === 'SUCCESS';
    const isSoftFailure = transition.outcome === 'SOFT_FAILURE';

    const nextConsecutiveFailures = isHardFailure ? monitor.consecutiveFailures + 1 : 0;
    const nextConsecutiveSuccesses = isSuccess ? monitor.consecutiveSuccesses + 1 : 0;
    const nextConsecutiveDegraded = isSoftFailure ? monitor.consecutiveDegraded + 1 : 0;

    const previousStatus = monitor.status;
    const nextStatus = transition.nextStatus;
    const statusChanged = previousStatus !== nextStatus;

    await prisma.$transaction(async (tx) => {
      await tx.monitor.update({
        where: { id: monitor.id },
        data: {
          status: nextStatus,
          consecutiveFailures: nextConsecutiveFailures,
          consecutiveSuccesses: nextConsecutiveSuccesses,
          consecutiveDegraded: nextConsecutiveDegraded,
          lastCheckedAt: new Date(),
          lastStatusChangeAt: statusChanged ? new Date() : monitor.lastStatusChangeAt,
        },
      });

      if (statusChanged) {
        await tx.monitorStateTransition.create({
          data: {
            monitorId: monitor.id,
            fromStatus: previousStatus,
            toStatus: nextStatus,
            reason: transition.transitionReason,
            metadata: {
              checkResultId: checkResult.id,
              error: transition.errorReason,
              latencyMs: transition.latencyMs,
            },
          },
        });
      }

      if (transition.shouldOpenIncident) {
        const openIncident = await tx.monitorIncident.findFirst({
          where: { monitorId: monitor.id, status: 'OPEN' },
          select: { id: true },
        });
        if (!openIncident) {
          await tx.monitorIncident.create({
            data: {
              monitorId: monitor.id,
              status: 'OPEN',
              rootCause: transition.errorReason,
              startedCheckId: checkResult.id,
            },
          });
        }
      }

      if (transition.shouldResolveIncident) {
        const openIncident = await tx.monitorIncident.findFirst({
          where: { monitorId: monitor.id, status: 'OPEN' },
          orderBy: { startedAt: 'desc' },
        });

        if (openIncident) {
          await tx.monitorIncident.update({
            where: { id: openIncident.id },
            data: {
              status: 'RESOLVED',
              resolvedAt: new Date(),
              resolvedCheckId: checkResult.id,
            },
          });
        }
      }
    });

    if (statusChanged && monitor.alertChannel?.isActive) {
      const eventType = nextStatus === 'DOWN' ? 'DOWN' : nextStatus === 'UP' ? 'RECOVERY' : null;
      if (eventType) {
        const dedupeKey = `${eventType}:${monitor.id}:${new Date().toISOString().slice(0, 16)}`;
        await sendDiscordAlert({
          prisma,
          monitorId: monitor.id,
          alertChannelId: monitor.alertChannelId,
          eventType,
          dedupeKey,
          cooldownSeconds: env.ALERT_COOLDOWN_SECONDS,
          webhookUrl: monitor.alertChannel.webhookUrl,
          payload: {
            monitorName: monitor.name,
            targetUrl: monitor.targetUrl,
            status: nextStatus,
            reason: transition.errorReason ?? transition.transitionReason,
            latencyMs: transition.latencyMs,
            timestamp: new Date().toISOString(),
          },
        });
      }
    }
  } finally {
    await releaseMonitorLock(monitorId);
  }
}
