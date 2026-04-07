import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { monitorPayloadSchema } from '@uptime/shared';
import { prisma } from '../../core/db/prisma.js';
import { AppError } from '../../core/errors/app-error.js';
import { scheduleMonitorJob, unscheduleMonitorJob } from '../../core/queue/queues.js';
import { createMonitor, updateMonitor } from './service.js';

const monitorIdSchema = z.object({ id: z.string().uuid() });

export async function monitorRoutes(app: FastifyInstance): Promise<void> {
  app.get('/monitors', { preHandler: [app.authenticate] }, async (request) => {
    const monitors = await prisma.monitor.findMany({
      where: { userId: request.user.userId },
      orderBy: [{ isPaused: 'asc' }, { createdAt: 'desc' }],
      include: {
        alertChannel: {
          select: { id: true, name: true, provider: true },
        },
      },
    });

    return { monitors };
  });

  app.post('/monitors', { preHandler: [app.authenticate] }, async (request, reply) => {
    const parsed = monitorPayloadSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.message, 400, 'VALIDATION_ERROR');
    }

    const created = await createMonitor(prisma, request.user.userId, parsed.data);
    await scheduleMonitorJob(created.id, created.intervalSeconds);

    return reply.code(201).send({ id: created.id });
  });

  app.get('/monitors/:id', { preHandler: [app.authenticate] }, async (request) => {
    const params = monitorIdSchema.parse(request.params);

    const monitor = await prisma.monitor.findFirst({
      where: { id: params.id, userId: request.user.userId },
      include: {
        alertChannel: {
          select: { id: true, name: true, provider: true },
        },
      },
    });

    if (!monitor) {
      throw new AppError('Monitor not found', 404, 'NOT_FOUND');
    }

    return { monitor };
  });

  app.put('/monitors/:id', { preHandler: [app.authenticate] }, async (request) => {
    const params = monitorIdSchema.parse(request.params);
    const parsed = monitorPayloadSchema.safeParse(request.body);

    if (!parsed.success) {
      throw new AppError(parsed.error.message, 400, 'VALIDATION_ERROR');
    }

    let updated: { id: string; intervalSeconds: number; isPaused: boolean };
    try {
      updated = await updateMonitor(prisma, params.id, request.user.userId, parsed.data);
    } catch {
      throw new AppError('Monitor not found', 404, 'NOT_FOUND');
    }

    if (!updated.isPaused) {
      await scheduleMonitorJob(updated.id, updated.intervalSeconds);
    }

    return { success: true };
  });

  app.post('/monitors/:id/pause', { preHandler: [app.authenticate] }, async (request) => {
    const params = monitorIdSchema.parse(request.params);

    const updated = await prisma.monitor.updateMany({
      where: { id: params.id, userId: request.user.userId },
      data: {
        isPaused: true,
        status: 'PAUSED',
        consecutiveFailures: 0,
        consecutiveSuccesses: 0,
        consecutiveDegraded: 0,
      },
    });

    if (updated.count === 0) {
      throw new AppError('Monitor not found', 404, 'NOT_FOUND');
    }

    await prisma.monitorStateTransition.create({
      data: {
        monitorId: params.id,
        fromStatus: null,
        toStatus: 'PAUSED',
        reason: 'Manual pause',
      },
    });

    await unscheduleMonitorJob(params.id);
    return { success: true };
  });

  app.post('/monitors/:id/resume', { preHandler: [app.authenticate] }, async (request) => {
    const params = monitorIdSchema.parse(request.params);

    const monitor = await prisma.monitor.findFirst({
      where: { id: params.id, userId: request.user.userId },
      select: { id: true, intervalSeconds: true },
    });

    if (!monitor) {
      throw new AppError('Monitor not found', 404, 'NOT_FOUND');
    }

    await prisma.monitor.update({
      where: { id: monitor.id },
      data: {
        isPaused: false,
        status: 'UP',
        consecutiveFailures: 0,
        consecutiveSuccesses: 0,
        consecutiveDegraded: 0,
      },
    });

    await prisma.monitorStateTransition.create({
      data: {
        monitorId: params.id,
        fromStatus: 'PAUSED',
        toStatus: 'UP',
        reason: 'Manual resume',
      },
    });

    await scheduleMonitorJob(monitor.id, monitor.intervalSeconds);
    return { success: true };
  });

  app.delete('/monitors/:id', { preHandler: [app.authenticate] }, async (request, reply) => {
    const params = monitorIdSchema.parse(request.params);

    const deleted = await prisma.monitor.deleteMany({
      where: { id: params.id, userId: request.user.userId },
    });

    if (deleted.count === 0) {
      throw new AppError('Monitor not found', 404, 'NOT_FOUND');
    }

    try {
      await unscheduleMonitorJob(params.id);
    } catch (error) {
      request.log.warn({ error, monitorId: params.id }, 'Failed to unschedule deleted monitor job');
    }

    return reply.code(204).send();
  });

  app.get('/monitors/:id/check-results', { preHandler: [app.authenticate] }, async (request) => {
    const params = monitorIdSchema.parse(request.params);
    const query = z
      .object({
        limit: z.coerce.number().int().min(1).max(1000).default(200),
      })
      .safeParse(request.query);

    if (!query.success) {
      throw new AppError(query.error.message, 400, 'VALIDATION_ERROR');
    }

    const monitor = await prisma.monitor.findFirst({
      where: { id: params.id, userId: request.user.userId },
      select: { id: true },
    });

    if (!monitor) {
      throw new AppError('Monitor not found', 404, 'NOT_FOUND');
    }

    const checkResults = await prisma.monitorCheckResult.findMany({
      where: { monitorId: params.id },
      orderBy: { checkedAt: 'desc' },
      take: query.data.limit,
    });

    return { checkResults };
  });
}
