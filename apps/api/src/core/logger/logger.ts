import pino from 'pino';

const loggerOptions =
  process.env.NODE_ENV === 'production'
    ? { level: 'info' as const }
    : {
        level: 'debug' as const,
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: true,
          },
        },
      };

export const logger = pino(loggerOptions);
