import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

process.env.JWT_SECRET = 'test-secret-value-with-at-least-20-chars';
process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/uptime_monitor';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.WEB_URL = 'http://localhost:3000';

const { prismaMock, queueMock } = vi.hoisted(() => ({
  prismaMock: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
    monitor: {
      findMany: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      deleteMany: vi.fn(),
      update: vi.fn(),
    },
    monitorCheckResult: {
      findMany: vi.fn(),
    },
    monitorIncident: {
      findMany: vi.fn(),
    },
    monitorStateTransition: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
    alertChannel: {
      findMany: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
    },
    $queryRaw: vi.fn(),
  },
  queueMock: {
    scheduleMonitorJob: vi.fn(),
    unscheduleMonitorJob: vi.fn(),
  },
}));

vi.mock('../src/core/db/prisma.js', () => ({
  prisma: prismaMock,
}));

vi.mock('../src/core/queue/queues.js', () => ({
  ...queueMock,
  monitorCheckQueue: { close: vi.fn() },
  redisConnection: { quit: vi.fn() },
}));

import { buildApp } from '../src/app.js';

describe('API routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(async () => {
    // no-op
  });

  it('returns health response', async () => {
    prismaMock.$queryRaw.mockResolvedValue([1]);
    const app = buildApp();
    await app.ready();
    const response = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(response.statusCode).toBe(200);
    await app.close();
  });

  it('rejects invalid monitor payload', async () => {
    const app = buildApp();
    await app.ready();
    const token = await app.jwt.sign({ userId: 'user-1', email: 'dev@example.com' });
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/monitors',
      headers: { authorization: `Bearer ${token}` },
      payload: { invalid: true },
    });

    expect(response.statusCode).toBe(400);
    await app.close();
  });
});
