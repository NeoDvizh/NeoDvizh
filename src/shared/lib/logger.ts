import pino from 'pino';
import { env } from '../config/env';

const isDevelopment = env.NODE_ENV === 'development';

export const logger = pino({
  level: isDevelopment ? 'debug' : 'info',
  transport: isDevelopment
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss Z',
          ignore: 'pid,hostname',
        },
      }
    : undefined,
  base: {
    service: 'nasha-ai-video',
    version: '1.0.0',
  },
  formatters: {
    level: (label) => ({ level: label }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

// Create child loggers for different contexts
export const createLogger = (context: string) => {
  return logger.child({ context });
};

// HTTP request logger
export const httpLogger = createLogger('http');

// Database logger
export const dbLogger = createLogger('database');

// Queue logger
export const queueLogger = createLogger('queue');

// Auth logger
export const authLogger = createLogger('auth');

// KIE AI logger
export const kieAiLogger = createLogger('kie-ai');
