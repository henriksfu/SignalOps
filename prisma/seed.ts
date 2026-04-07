import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { config } from 'dotenv';

config();

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_USER_EMAIL ?? 'demo@uptime.local';
  const password = process.env.SEED_USER_PASSWORD ?? 'DemoPassword123!';
  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      passwordHash,
    },
    create: {
      email,
      passwordHash,
    },
  });

  const alertChannel = await prisma.alertChannel.upsert({
    where: {
      userId_name: {
        userId: user.id,
        name: 'Primary Discord',
      },
    },
    update: {},
    create: {
      userId: user.id,
      name: 'Primary Discord',
      webhookUrl: 'https://discord.com/api/webhooks/replace/with-real-url',
    },
  });

  const monitors = [
    {
      name: 'OpenAI API',
      targetUrl: 'https://api.openai.com/v1/models',
      method: 'GET' as const,
      expectedStatusMode: 'RANGE' as const,
      expectedStatusMin: 200,
      expectedStatusMax: 499,
      timeoutMs: 8000,
      intervalSeconds: 60,
    },
    {
      name: 'GitHub',
      targetUrl: 'https://github.com',
      method: 'GET' as const,
      expectedStatusMode: 'EXACT' as const,
      expectedStatusCode: 200,
      timeoutMs: 5000,
      intervalSeconds: 30,
    },
  ];

  for (const monitor of monitors) {
    const existing = await prisma.monitor.findFirst({
      where: { userId: user.id, name: monitor.name },
      select: { id: true },
    });

    if (existing) {
      await prisma.monitor.update({
        where: { id: existing.id },
        data: {
          ...monitor,
          alertChannelId: alertChannel.id,
        },
      });
      continue;
    }

    await prisma.monitor.create({
      data: {
        userId: user.id,
        alertChannelId: alertChannel.id,
        ...monitor,
        requestHeaders: {},
        region: process.env.WORKER_REGION ?? 'us-west-1',
      },
    });
  }

  console.log('Seed complete');
  console.log(`Demo email: ${email}`);
  console.log(`Demo password: ${password}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
