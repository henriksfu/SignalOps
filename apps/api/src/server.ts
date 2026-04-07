import { buildApp } from './app.js';
import { env } from './core/config/env.js';
import { prisma } from './core/db/prisma.js';
import { monitorCheckQueue, redisConnection, scheduleMonitorJob } from './core/queue/queues.js';

const app = buildApp();
let schedulerRetryTimer: NodeJS.Timeout | null = null;

const bootstrapScheduler = async (): Promise<void> => {
  const activeMonitors = await prisma.monitor.findMany({
    where: { isPaused: false },
    select: { id: true, intervalSeconds: true },
  });

  await Promise.all(
    activeMonitors.map((monitor) => scheduleMonitorJob(monitor.id, monitor.intervalSeconds)),
  );
};

const scheduleBootstrapWithRetry = async (): Promise<void> => {
  try {
    await bootstrapScheduler();
    app.log.info('Monitor scheduler initialized');
  } catch (error) {
    app.log.warn(
      { error },
      'Failed to initialize scheduler (DB/Redis unavailable). Retrying in 10s.',
    );

    if (schedulerRetryTimer) {
      clearTimeout(schedulerRetryTimer);
    }
    schedulerRetryTimer = setTimeout(() => {
      void scheduleBootstrapWithRetry();
    }, 10_000);
  }
};

const start = async () => {
  try {
    await app.listen({
      host: '0.0.0.0',
      port: env.APP_PORT,
    });
    app.log.info(`API listening on ${env.APP_PORT}`);
    void scheduleBootstrapWithRetry();
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

start();

const shutdown = async (signal: string) => {
  app.log.info({ signal }, 'Shutting down');
  if (schedulerRetryTimer) {
    clearTimeout(schedulerRetryTimer);
  }
  await app.close();
  await monitorCheckQueue.close();
  await redisConnection.quit();
  await prisma.$disconnect();
  process.exit(0);
};

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    void shutdown(signal);
  });
}
