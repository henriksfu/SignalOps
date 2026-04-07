import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from '../config/env.js';

export const redisConnection = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

redisConnection.on('error', (error) => {
  // Prevent noisy unhandled error events when Redis is offline.
  console.error('[api][redis] connection error:', error.message);
});

export const monitorCheckQueue = new Queue('monitor-checks', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: {
      count: 500,
      age: 60 * 60 * 24,
    },
    removeOnFail: {
      count: 500,
      age: 60 * 60 * 24 * 7,
    },
  },
});

export async function scheduleMonitorJob(monitorId: string, intervalSeconds: number): Promise<void> {
  const repeatables = await monitorCheckQueue.getRepeatableJobs();
  const matching = repeatables.filter((job) => job.name === 'check-monitor' && job.id === monitorId);

  for (const job of matching) {
    if (job.key) {
      try {
        await monitorCheckQueue.removeRepeatableByKey(job.key);
      } catch (error) {
        console.warn('[api][queue] failed to remove repeatable job key during reschedule', {
          monitorId,
          key: job.key,
          error,
        });
      }
    }
  }

  await monitorCheckQueue.add(
    'check-monitor',
    { monitorId },
    {
      jobId: monitorId,
      repeat: {
        every: intervalSeconds * 1000,
      },
    },
  );
}

export async function unscheduleMonitorJob(monitorId: string): Promise<void> {
  const repeatables = await monitorCheckQueue.getRepeatableJobs();
  const matching = repeatables.filter((job) => job.name === 'check-monitor' && job.id === monitorId);

  for (const job of matching) {
    if (job.key) {
      try {
        await monitorCheckQueue.removeRepeatableByKey(job.key);
      } catch (error) {
        console.warn('[api][queue] failed to remove repeatable job key during unschedule', {
          monitorId,
          key: job.key,
          error,
        });
      }
    }
  }
}
