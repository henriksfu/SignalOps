import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendDiscordAlert } from './alert-service.js';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

describe('sendDiscordAlert', () => {
  beforeEach(() => {
    fetchMock.mockReset();
  });

  it('skips when a recent alert exists in cooldown window', async () => {
    const prisma = {
      notificationSent: {
        findFirst: vi.fn().mockResolvedValue({ id: 'existing' }),
        create: vi.fn(),
      },
    };

    const sent = await sendDiscordAlert({
      prisma: prisma as never,
      monitorId: 'monitor-1',
      alertChannelId: 'channel-1',
      eventType: 'DOWN',
      dedupeKey: 'test',
      cooldownSeconds: 300,
      webhookUrl: 'https://example.test',
      payload: {
        monitorName: 'API',
        targetUrl: 'https://api.example.test',
        status: 'DOWN',
        reason: 'Timeout',
        latencyMs: null,
        timestamp: new Date().toISOString(),
      },
    });

    expect(sent).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends and records notification when not deduped', async () => {
    const prisma = {
      notificationSent: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 'created' }),
      },
    };

    fetchMock.mockResolvedValue({ ok: true });

    const sent = await sendDiscordAlert({
      prisma: prisma as never,
      monitorId: 'monitor-1',
      alertChannelId: 'channel-1',
      eventType: 'RECOVERY',
      dedupeKey: 'test',
      cooldownSeconds: 300,
      webhookUrl: 'https://example.test',
      payload: {
        monitorName: 'API',
        targetUrl: 'https://api.example.test',
        status: 'UP',
        reason: 'Recovered',
        latencyMs: 120,
        timestamp: new Date().toISOString(),
      },
    });

    expect(sent).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(prisma.notificationSent.create).toHaveBeenCalledTimes(1);
  });
});
