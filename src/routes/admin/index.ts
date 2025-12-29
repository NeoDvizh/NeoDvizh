import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { bearer } from '@elysiajs/bearer';
import { env } from '../../shared/config/env';
import { validateUser } from '../../features/auth/service';
import {
  getAllUsers,
  disableUser,
  enableUser,
  addCredits,
} from '../../entities/user/repository';
import {
  getAllVideoTasks,
  findVideoTaskById,
  updateVideoTaskStatus,
  completeVideoTask,
  incrementRetryCount,
} from '../../entities/video-task/repository';
import { createAdminLog } from '../../entities/admin-log/repository';
import { queueVideoGeneration } from '../../features/video-queue/queue';
import {
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/lib/errors';
import { providersRoutes } from './providers';
import { promocodesRoutes } from './promocodes';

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
    .derive(async ({ bearer, jwt, request }) => {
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

      const ipAddress = request.headers.get('x-forwarded-for') || undefined;
      const userAgent = request.headers.get('user-agent') || undefined;

      return { admin: user, ipAddress, userAgent };
    });

export const adminRoutes = new Elysia({ prefix: '/admin' })
  .use(adminAuthDecorator)
  // User management
  .get(
    '/users',
    async ({ query }) => {
      const page = parseInt(query.page || '1', 10);
      const limit = parseInt(query.limit || '20', 10);
      const search = query.search;

      const result = await getAllUsers({ page, limit, search });

      return {
        success: true,
        data: result.items.map((u) => ({
          id: u.id,
          email: u.email,
          name: u.name,
          role: u.role,
          plan: u.plan,
          credits: u.credits,
          isActive: u.isActive,
          emailVerified: u.emailVerified,
          createdAt: u.createdAt,
          lastLoginAt: u.lastLoginAt,
        })),
        meta: result.meta,
      };
    },
    {
      query: t.Object({
        page: t.Optional(t.String()),
        limit: t.Optional(t.String()),
        search: t.Optional(t.String()),
      }),
    }
  )
  .post(
    '/users/:id/disable',
    async ({ admin, params, body, ipAddress, userAgent }) => {
      const user = await disableUser(params.id, (body as { reason?: string }).reason);

      await createAdminLog({
        adminId: admin.id,
        action: 'user_disabled',
        targetType: 'user',
        targetId: params.id,
        description: `User disabled: ${(body as { reason?: string }).reason || 'No reason provided'}`,
        newValue: { isActive: false, reason: (body as { reason?: string }).reason },
        ipAddress,
        userAgent,
      });

      return {
        success: true,
        data: { id: user.id, isActive: user.isActive },
      };
    },
    {
      body: t.Object({
        reason: t.Optional(t.String()),
      }),
    }
  )
  .post('/users/:id/enable', async ({ admin, params, ipAddress, userAgent }) => {
    const user = await enableUser(params.id);

    await createAdminLog({
      adminId: admin.id,
      action: 'user_enabled',
      targetType: 'user',
      targetId: params.id,
      description: 'User enabled',
      newValue: { isActive: true },
      ipAddress,
      userAgent,
    });

    return {
      success: true,
      data: { id: user.id, isActive: user.isActive },
    };
  })
  .post(
    '/users/:id/credits',
    async ({ admin, params, body, ipAddress, userAgent }) => {
      await addCredits(params.id, ((body as { amount: number }).amount));

      await createAdminLog({
        adminId: admin.id,
        action: 'user_credits_modified',
        targetType: 'user',
        targetId: params.id,
        description: `Added ${((body as { amount: number }).amount)} credits`,
        newValue: { creditsAdded: ((body as { amount: number }).amount) },
        ipAddress,
        userAgent,
      });

      return {
        success: true,
        data: { message: `Added ${((body as { amount: number }).amount)} credits` },
      };
    },
    {
      body: t.Object({
        amount: t.Number(),
      }),
    }
  )
  // Video management
  .get(
    '/videos',
    async ({ query }) => {
      const page = parseInt(query.page || '1', 10);
      const limit = parseInt(query.limit || '20', 10);
      const status = query.status as any;
      const userId = query.userId;

      const result = await getAllVideoTasks({ page, limit, status, userId });

      return {
        success: true,
        data: result.items.map((v) => ({
          id: v.id,
          userId: v.userId,
          status: v.status,
          prompt: v.prompt.slice(0, 100),
          model: v.model,
          retryCount: v.retryCount,
          errorMessage: v.errorMessage,
          createdAt: v.createdAt,
          completedAt: v.completedAt,
        })),
        meta: result.meta,
      };
    },
    {
      query: t.Object({
        page: t.Optional(t.String()),
        limit: t.Optional(t.String()),
        status: t.Optional(t.String()),
        userId: t.Optional(t.String()),
      }),
    }
  )
  .post('/videos/:id/retry', async ({ admin, params, ipAddress, userAgent }) => {
    const task = await findVideoTaskById(params.id);
    if (!task) {
      throw new NotFoundError('Video task');
    }

    const retryCount = await incrementRetryCount(params.id);
    await queueVideoGeneration(params.id, task.userId);

    await createAdminLog({
      adminId: admin.id,
      action: 'video_task_retry',
      targetType: 'video_task',
      targetId: params.id,
      description: `Video task retry initiated (attempt ${retryCount})`,
      newValue: { retryCount },
      ipAddress,
      userAgent,
    });

    return {
      success: true,
      data: { id: params.id, retryCount, status: 'queued' },
    };
  })
  .post(
    '/videos/:id/force-complete',
    async ({ admin, params, body, ipAddress, userAgent }) => {
      const task = await findVideoTaskById(params.id);
      if (!task) {
        throw new NotFoundError('Video task');
      }

      await completeVideoTask(params.id, {
        resultVideoUrl: (body as { videoUrl: string }).videoUrl,
        resultThumbnailUrl: (body as { thumbnailUrl?: string }).thumbnailUrl,
      });

      await createAdminLog({
        adminId: admin.id,
        action: 'video_task_force_complete',
        targetType: 'video_task',
        targetId: params.id,
        description: 'Video task force completed by admin',
        previousValue: { status: task.status },
        newValue: { status: 'completed', videoUrl: (body as { videoUrl: string }).videoUrl },
        ipAddress,
        userAgent,
      });

      return {
        success: true,
        data: { id: params.id, status: 'completed' },
      };
    },
    {
      body: t.Object({
        videoUrl: t.String(),
        thumbnailUrl: t.Optional(t.String()),
      }),
    }
  );

// Extend admin routes with providers
export const adminRoutesWithProviders = (app: Elysia) =>
  app
    .use(adminRoutes)
    .use(providersRoutes)
    .use(promocodesRoutes);
