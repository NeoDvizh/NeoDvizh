import { Elysia } from 'elysia';
import { checkDatabaseHealth } from '../../shared/lib/database';
import { checkRedisHealth } from '../../shared/lib/redis';

export const healthRoutes = new Elysia({ prefix: '/health' })
  .get('/live', () => {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  })
  .get('/ready', async () => {
    const [dbHealthy, redisHealthy] = await Promise.all([
      checkDatabaseHealth(),
      checkRedisHealth(),
    ]);

    const isReady = dbHealthy && redisHealthy;

    return {
      status: isReady ? 'ready' : 'not_ready',
      checks: {
        database: dbHealthy ? 'healthy' : 'unhealthy',
        redis: redisHealthy ? 'healthy' : 'unhealthy',
      },
      timestamp: new Date().toISOString(),
    };
  });
