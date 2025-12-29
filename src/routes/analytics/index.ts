import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { bearer } from '@elysiajs/bearer';
import { env } from '../../shared/config/env';
import { validateUser } from '../../features/auth/service';
import { getVideoAnalytics, getQueueStats } from '../../entities/video-task/repository';
import { getQueueStats as getBullQueueStats } from '../../features/video-queue/queue';
import { UnauthorizedError, ForbiddenError } from '../../shared/lib/errors';

// Admin auth middleware
const adminAuthDecorator = (app: Elysia) =>
  app
    .use(bearer())
    .use(
      jwt({
        name: 'jwt',
        secret: env.JWT_ACCESS_SECRET,
      })
    )
    .derive(async ({ bearer, jwt }) => {
      if (!bearer) {
        throw new UnauthorizedError('Missing authorization token');
      }

      const payload = await jwt.verify(bearer);
      if (!payload || typeof payload !== 'object') {
        throw new UnauthorizedError('Invalid token');
      }

      const user = await validateUser({ id: (payload as any).id, email: (payload as any).email || "", role: (payload as any).role || "user" });

      // Check admin role
      if (user.role !== 'admin' && user.role !== 'superadmin') {
        throw new ForbiddenError('Admin access required');
      }

      return { admin: user };
    });

export const analyticsRoutes = new Elysia({ prefix: '/analytics' })
  .use(adminAuthDecorator)
  .get(
    '/videos',
    async ({ query }) => {
      const startDate = query.startDate ? new Date(query.startDate) : undefined;
      const endDate = query.endDate ? new Date(query.endDate) : undefined;

      const analytics = await getVideoAnalytics(startDate, endDate);

      return {
        success: true,
        data: analytics,
      };
    },
    {
      query: t.Object({
        startDate: t.Optional(t.String()),
        endDate: t.Optional(t.String()),
      }),
    }
  )
  .get('/system', async () => {
    const [dbQueueStats, bullQueueStats] = await Promise.all([
      getQueueStats(),
      getBullQueueStats(),
    ]);

    const totalErrors = bullQueueStats.videoGeneration.failed;
    const totalJobs =
      bullQueueStats.videoGeneration.completed + bullQueueStats.videoGeneration.failed;
    const errorRate = totalJobs > 0 ? (totalErrors / totalJobs) * 100 : 0;

    return {
      success: true,
      data: {
        database: {
          queuedTasks: dbQueueStats.queueDepth,
          processingTasks: dbQueueStats.activeJobs,
        },
        queue: {
          waiting: bullQueueStats.videoGeneration.waiting,
          active: bullQueueStats.videoGeneration.active,
          completed: bullQueueStats.videoGeneration.completed,
          failed: bullQueueStats.videoGeneration.failed,
        },
        metrics: {
          errorRate: Math.round(errorRate * 100) / 100,
          activeWorkers: bullQueueStats.videoGeneration.active,
        },
      },
    };
  });
