import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../core/db/prisma.js';
import { AppError } from '../../core/errors/app-error.js';

const createAlertChannelSchema = z.object({
  name: z.string().min(2).max(64),
  webhookUrl: z.string().url(),
});

export async function alertRoutes(app: FastifyInstance): Promise<void> {
  app.get('/alert-channels', { preHandler: [app.authenticate] }, async (request) => {
    const channels = await prisma.alertChannel.findMany({
      where: { userId: request.user.userId },
      orderBy: { createdAt: 'desc' },
    });

    return { channels };
  });

  app.post('/alert-channels', { preHandler: [app.authenticate] }, async (request, reply) => {
    const parsed = createAlertChannelSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.message, 400, 'VALIDATION_ERROR');
    }

    const channel = await prisma.alertChannel.create({
      data: {
        userId: request.user.userId,
        name: parsed.data.name,
        webhookUrl: parsed.data.webhookUrl,
      },
    });

    return reply.code(201).send({ channel });
  });

  app.post('/alert-channels/:id/test', { preHandler: [app.authenticate] }, async (request) => {
    const params = z.object({ id: z.string().uuid() }).parse(request.params);

    const channel = await prisma.alertChannel.findFirst({
      where: { id: params.id, userId: request.user.userId },
    });

    if (!channel) {
      throw new AppError('Alert channel not found', 404, 'NOT_FOUND');
    }

    const payload = {
      embeds: [
        {
          title: 'Uptime Monitor Test Alert',
          description: 'Discord integration is configured correctly.',
          color: 0x2f855a,
          timestamp: new Date().toISOString(),
        },
      ],
    };

    const response = await fetch(channel.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new AppError('Failed to send test webhook', 502, 'WEBHOOK_ERROR');
    }

    return { success: true };
  });
}
