import Redis from 'ioredis';
import { env } from '../config/env';
import { createLogger } from './logger';

const logger = createLogger('redis');

// Create Redis connection
export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null, // Required for BullMQ
  enableReadyCheck: true,
  retryStrategy: (times) => {
    if (times > 10) {
      logger.error('Redis connection failed after 10 retries');
      return null;
    }
    return Math.min(times * 200, 2000);
  },
});

redis.on('connect', () => {
  logger.info('Redis connected');
});

redis.on('error', (error) => {
  logger.error({ err: error.message }, 'Redis connection error');
});

redis.on('close', () => {
  logger.warn('Redis connection closed');
});

redis.on('ready', () => {
  logger.info('Redis ready');
});

// Health check for Redis
export const checkRedisHealth = async (): Promise<boolean> => {
  try {
    const pong = await redis.ping();
    return pong === 'PONG';
  } catch (error) {
    const err = error as Error;
    logger.error({ err: err.message }, 'Redis health check failed');
    return false;
  }
};

// Connect to Redis (wait for ready state)
export const connectRedis = async (): Promise<void> => {
  if (redis.status === 'ready') {
    logger.info('Redis already connected');
    return;
  }
  
  if (redis.status === 'connecting' || redis.status === 'connect') {
    // Wait for ready event
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Redis connection timeout'));
      }, 10000);
      
      redis.once('ready', () => {
        clearTimeout(timeout);
        resolve();
      });
      
      redis.once('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });
  }
  
  // Not connected, initiate connection
  await redis.connect();
};

// Close Redis connection
export const closeRedisConnection = async (): Promise<void> => {
  await redis.quit();
  logger.info('Redis connection closed gracefully');
};
