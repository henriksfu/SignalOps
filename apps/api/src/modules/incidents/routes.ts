import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../core/db/prisma.js';
import { AppError } from '../../core/errors/app-error.js';

export async function incidentRoutes(app: FastifyInstance): Promise<void> {
  app.get('/monitors/:id/incidents', { preHandler: [app.authenticate] }, async (request) => {
    const params = z.object({ id: z.string().uuid() }).parse(request.params);

    const monitor = await prisma.monitor.findFirst({
      where: { id: params.id, userId: request.user.userId },
      select: { id: true },
    });

    if (!monitor) {
      throw new AppError('Monitor not found', 404, 'NOT_FOUND');
    }

    const incidents = await prisma.monitorIncident.findMany({
      where: { monitorId: params.id },
      orderBy: { startedAt: 'desc' },
      take: 200,
    });

    const transitions = await prisma.monitorStateTransition.findMany({
      where: { monitorId: params.id },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    return { incidents, transitions };
  });
}
