import { Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from './runtime/env.js';
import { logger } from './runtime/logger.js';
import { processCheckMonitor } from './jobs/check-monitor.js';

const connection = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

connection.on('error', (error) => {
  logger.warn({ error }, 'Redis unavailable for worker');
});

connection.on('ready', () => {
  logger.info('Worker Redis connection ready');
});

const worker = new Worker('monitor-checks', processCheckMonitor, {
  connection,
  concurrency: 25,
});

worker.on('completed', (job) => {
  logger.debug({ jobId: job.id }, 'Check job completed');
});

worker.on('failed', (job, error) => {
  logger.error({ jobId: job?.id, error }, 'Check job failed');
});

const shutdown = async (signal: string) => {
  logger.info({ signal }, 'Worker shutting down');
  await worker.close();
  await connection.quit();
  process.exit(0);
};

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    void shutdown(signal);
  });
}
