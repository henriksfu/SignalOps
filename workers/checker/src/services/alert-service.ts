import type { AlertType, PrismaClient } from '@prisma/client';

type SendAlertInput = {
  prisma: PrismaClient;
  monitorId: string;
  alertChannelId: string | null;
  eventType: AlertType;
  dedupeKey: string;
  cooldownSeconds: number;
  payload: {
    monitorName: string;
    targetUrl: string;
    status: string;
    reason: string;
    latencyMs: number | null;
    timestamp: string;
  };
  webhookUrl: string | null;
};

async function recentlySent(
  prisma: PrismaClient,
  monitorId: string,
  eventType: AlertType,
  cooldownSeconds: number,
): Promise<boolean> {
  const since = new Date(Date.now() - cooldownSeconds * 1000);
  const existing = await prisma.notificationSent.findFirst({
    where: {
      monitorId,
      eventType,
      sentAt: {
        gte: since,
      },
    },
    select: { id: true },
  });
  return Boolean(existing);
}

export async function sendDiscordAlert(input: SendAlertInput): Promise<boolean> {
  if (!input.webhookUrl) {
    return false;
  }

  if (await recentlySent(input.prisma, input.monitorId, input.eventType, input.cooldownSeconds)) {
    return false;
  }

  const color =
    input.eventType === 'DOWN' ? 0xb42318 : input.eventType === 'RECOVERY' ? 0x1f8f4e : 0x1570ef;

  const embedPayload = {
    embeds: [
      {
        title:
          input.eventType === 'DOWN'
            ? 'Monitor Down'
            : input.eventType === 'RECOVERY'
              ? 'Monitor Recovered'
              : 'Monitor Alert',
        color,
        fields: [
          { name: 'Monitor', value: input.payload.monitorName, inline: true },
          { name: 'URL', value: input.payload.targetUrl, inline: false },
          { name: 'Status', value: input.payload.status, inline: true },
          { name: 'Latency', value: String(input.payload.latencyMs ?? 'n/a'), inline: true },
          { name: 'Reason', value: input.payload.reason, inline: false },
        ],
        timestamp: input.payload.timestamp,
      },
    ],
  };

  const response = await fetch(input.webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(embedPayload),
  });

  if (!response.ok) {
    return false;
  }

  await input.prisma.notificationSent.create({
    data: {
      monitorId: input.monitorId,
      alertChannelId: input.alertChannelId,
      eventType: input.eventType,
      dedupeKey: input.dedupeKey,
      payload: embedPayload,
    },
  });

  return true;
}
