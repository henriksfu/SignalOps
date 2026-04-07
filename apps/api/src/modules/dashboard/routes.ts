import type { FastifyInstance } from 'fastify';
import { subDays } from '../monitors/time-utils.js';
import { prisma } from '../../core/db/prisma.js';

function calculateUptime(successfulChecks: number, totalChecks: number): number {
  if (totalChecks === 0) {
    return 100;
  }

  return Number(((successfulChecks / totalChecks) * 100).toFixed(2));
}

export async function dashboardRoutes(app: FastifyInstance): Promise<void> {
  app.get('/dashboard/summary', { preHandler: [app.authenticate] }, async (request) => {
    const userId = request.user.userId;

    const [monitors, recentChecks, incidents] = await Promise.all([
      prisma.monitor.findMany({
        where: { userId },
        select: {
          id: true,
          status: true,
          isPaused: true,
          name: true,
          targetUrl: true,
          updatedAt: true,
        },
      }),
      prisma.monitorCheckResult.findMany({
        where: {
          monitor: {
            userId,
          },
          checkedAt: {
            gte: subDays(1),
          },
        },
        select: {
          monitorId: true,
          success: true,
          latencyMs: true,
        },
      }),
      prisma.monitorIncident.findMany({
        where: {
          monitor: {
            userId,
          },
        },
        orderBy: { startedAt: 'desc' },
        take: 20,
      }),
    ]);

    const totalMonitors = monitors.length;
    const upCount = monitors.filter((m) => m.status === 'UP').length;
    const degradedCount = monitors.filter((m) => m.status === 'DEGRADED').length;
    const downCount = monitors.filter((m) => m.status === 'DOWN').length;
    const pausedCount = monitors.filter((m) => m.isPaused).length;

    const totalChecks = recentChecks.length;
    const successfulChecks = recentChecks.filter((check) => check.success).length;
    const latencyValues = recentChecks.map((check) => check.latencyMs).filter((v): v is number => v !== null);

    const averageLatencyMs =
      latencyValues.length > 0
        ? Number((latencyValues.reduce((acc, value) => acc + value, 0) / latencyValues.length).toFixed(2))
        : 0;

    return {
      stats: {
        totalMonitors,
        upCount,
        degradedCount,
        downCount,
        pausedCount,
        uptimePercentage24h: calculateUptime(successfulChecks, totalChecks),
        averageLatencyMs,
      },
      monitors,
      recentIncidents: incidents,
    };
  });
}
