import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { bearer } from '@elysiajs/bearer';
import { env } from '../../shared/config/env';
import { validateUser } from '../../features/auth/service';
import { db } from '../../shared/lib/database';
import { videoTasks } from '../../entities/video-task/schema';
import { imageTasks } from '../../entities/image-task/schema';
import { sql, desc } from 'drizzle-orm';
import { UnauthorizedError, ForbiddenError } from '../../shared/lib/errors';

const adminLogsAuth = (app: Elysia) =>
  app
    .use(bearer())
    .use(jwt({ name: 'jwt', secret: env.JWT_ACCESS_SECRET }))
    .derive(async ({ bearer, jwt }) => {
      if (!bearer) throw new UnauthorizedError('Missing authorization token');
      const payload = await jwt.verify(bearer);
      if (!payload || typeof payload !== 'object') throw new UnauthorizedError('Invalid token');
      const user = await validateUser({ id: (payload as any).id, email: (payload as any).email || "", role: (payload as any).role || "user" });
      if (user.role !== 'admin' && user.role !== 'superadmin') throw new ForbiddenError('Admin access required');
      return { admin: user };
    });

export const logsRoutes = new Elysia({ prefix: '/admin' })
  .use(adminLogsAuth)
  .get('/logs', async ({ query }) => {
    const userId = query.userId;
    const startDate = query.startDate;
    const endDate = query.endDate;
    const limit = parseInt(query.limit || '100', 10);

    // Получаем video_tasks
    const videoResults = await db.select({
      id: videoTasks.id,
      userId: videoTasks.userId,
      type: sql<string>`'video'`,
      model: videoTasks.model,
      providerName: sql<string>`'runway'`,
      status: videoTasks.status,
      createdAt: videoTasks.createdAt,
    }).from(videoTasks).orderBy(desc(videoTasks.createdAt)).limit(limit);

    // Получаем image_tasks с providerName
    const imageResults = await db.select({
      id: imageTasks.id,
      userId: imageTasks.userId,
      type: sql<string>`'image'`,
      model: imageTasks.model,
      providerName: imageTasks.providerName,
      status: imageTasks.status,
      createdAt: imageTasks.createdAt,
    }).from(imageTasks).orderBy(desc(imageTasks.createdAt)).limit(limit);

    // Объединяем и сортируем
    let allLogs = [...videoResults, ...imageResults]
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, limit);

    // Фильтрация по userId
    if (userId && userId !== 'all') {
      allLogs = allLogs.filter(log => log.userId === userId);
    }

    // Фильтрация по датам
    if (startDate) {
      const start = new Date(startDate);
      allLogs = allLogs.filter(log => new Date(log.createdAt || 0) >= start);
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      allLogs = allLogs.filter(log => new Date(log.createdAt || 0) <= end);
    }

    return {
      success: true,
      data: allLogs.map(log => ({
        id: log.id,
        userId: log.userId,
        modelName: log.model,
        providerName: log.providerName,
        operation: log.type,
        status: log.status,
        tokensUsed: 0,
        createdAt: log.createdAt,
      })),
    };
  }, {
    query: t.Object({
      userId: t.Optional(t.String()),
      startDate: t.Optional(t.String()),
      endDate: t.Optional(t.String()),
      limit: t.Optional(t.String()),
    }),
  });
