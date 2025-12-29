import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { bearer } from '@elysiajs/bearer';
import { env } from '../../shared/config/env';
import { validateUser } from '../../features/auth/service';
import {
  findUserById,
  updateUser,
  deleteUser,
  findTariffById,
} from '../../entities/user/repository';
import {
  getUserMonthlyUsage,
  getUserUsageRecords,
} from '../../entities/usage-record/repository';
import { UnauthorizedError, NotFoundError } from '../../shared/lib/errors';
import type { UserPayload } from '../../shared/types';

// Auth middleware decorator
const authDecorator = (app: Elysia) =>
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

      const user = await validateUser({ id: (payload as any).id, email: (payload as any).email || '', role: (payload as any).role || 'user' });
      return { user };
    });

export const userRoutes = new Elysia({ prefix: '/users' })
  .use(authDecorator)
  .get('/me', async ({ user }) => {
    console.log('DEBUG user from auth:', JSON.stringify(user));
    const fullUser = await findUserById(user.id);
    const tariff = fullUser?.tariffId ? await findTariffById(fullUser.tariffId) : null;
    console.log("fullUser:", JSON.stringify(fullUser, null, 2));
    if (!fullUser) {
      throw new NotFoundError('User');
    }

    return {
      success: true,
      data: {
        id: fullUser.id,
        email: fullUser.email || null,
        name: fullUser.name || null,
        role: fullUser.role || 'user',
        plan: tariff?.name?.toLowerCase() || fullUser.plan || 'free',
        credits: fullUser.credits ?? 0,
        emailVerified: fullUser.emailVerified || false,
        avatarUrl: fullUser.avatarUrl || null,
        timezone: fullUser.timezone || null,
        emailNotifications: fullUser.emailNotifications ?? true,
        createdAt: fullUser.createdAt || new Date(),
        tariffExpiresAt: fullUser.tariffExpiresAt || null,
      },
    };
  })
  .patch(
    '/me',
    async ({ user, body }) => {
      const updated = await updateUser(user.id, {
        name: body.name,
        avatarUrl: body.avatarUrl,
        timezone: body.timezone,
        emailNotifications: body.emailNotifications,
      });

      return {
        success: true,
        data: {
          id: updated.id,
          name: updated.name,
          avatarUrl: updated.avatarUrl,
          timezone: updated.timezone,
          emailNotifications: updated.emailNotifications,
        },
      };
    },
    {
      body: t.Object({
        name: t.Optional(t.String()),
        avatarUrl: t.Optional(t.String()),
        timezone: t.Optional(t.String()),
        emailNotifications: t.Optional(t.Boolean()),
      }),
    }
  )
  .delete('/me', async ({ user }) => {
    await deleteUser(user.id);

    return {
      success: true,
      data: { message: 'Account deleted successfully' },
    };
  })
  .get('/me/stats', async ({ user }) => {
    console.log('DEBUG user from auth:', JSON.stringify(user));
    const fullUser = await findUserById(user.id);
    const tariff = fullUser?.tariffId ? await findTariffById(fullUser.tariffId) : null;
    console.log("fullUser:", JSON.stringify(fullUser, null, 2));
    if (!fullUser) {
      throw new NotFoundError('User');
    }

    const monthlyUsage = await getUserMonthlyUsage(user.id);

    return {
      success: true,
      data: {
        credits: parseInt(fullUser.credits, 10),
        plan: tariff?.name?.toLowerCase() || fullUser.plan || 'free',
        videosGenerated: monthlyUsage.totalActions || 0,
        creditsUsed: monthlyUsage.totalCreditsUsed || 0,
        memberSince: fullUser.createdAt,
      },
    };
  });

// User quota and usage routes
export const userQuotaRoutes = new Elysia({ prefix: '/user' })
  .use(authDecorator)
  .get('/limits', async ({ user }) => {
    console.log('DEBUG user from auth:', JSON.stringify(user));
    const fullUser = await findUserById(user.id);
    const tariff = fullUser?.tariffId ? await findTariffById(fullUser.tariffId) : null;
    console.log("fullUser:", JSON.stringify(fullUser, null, 2));
    if (!fullUser) {
      throw new NotFoundError('User');
    }

    const limits = {
      free: { maxCredits: 50, monthlyRefresh: 10 },
      pro: { maxCredits: 500, monthlyRefresh: 100 },
      enterprise: { maxCredits: 10000, monthlyRefresh: 1000 },
    };

    const planLimits = limits[fullUser.plan as keyof typeof limits] || limits.free;

    return {
      success: true,
      data: {
        plan: tariff?.name?.toLowerCase() || fullUser.plan || 'free',
        credits: parseInt(fullUser.credits, 10),
        maxCredits: planLimits.maxCredits,
        monthlyRefresh: planLimits.monthlyRefresh,
      },
    };
  })
  .get(
    '/usage',
    async ({ user, query }) => {
      const page = parseInt(query.page || '1', 10);
      const limit = parseInt(query.limit || '20', 10);

      const [records, monthlyUsage] = await Promise.all([
        getUserUsageRecords({
          userId: user.id,
          page,
          limit,
        }),
        getUserMonthlyUsage(user.id),
      ]);

      return {
        success: true,
        data: {
          records: records.items,
          meta: records.meta,
          monthly: monthlyUsage,
        },
      };
    },
    {
      query: t.Object({
        page: t.Optional(t.String()),
        limit: t.Optional(t.String()),
      }),
    }
  )
  .post('/upgrade', async ({ user }) => {
    // Placeholder for payment integration
    return {
      success: true,
      data: {
        message: 'Upgrade flow placeholder - integrate with payment provider',
        currentPlan: 'free',
      },
    };
  });

// История генераций пользователя
userRoutes.get('/generations', async ({ user }) => {
  const { db } = await import('../../shared/lib/database');
  const { videoTasks } = await import('../../entities/video-task/schema');
  const { imageTasks } = await import('../../entities/image-task/schema');
  const { usageRecords } = await import('../../entities/usage-record/schema');
  const { eq, desc } = await import('drizzle-orm');

  const videoResults = await db.select().from(videoTasks)
    .where(eq(videoTasks.userId, user.id))
    .orderBy(desc(videoTasks.createdAt))
    .limit(50);

  const imageResults = await db.select().from(imageTasks)
    .where(eq(imageTasks.userId, user.id))
    .orderBy(desc(imageTasks.createdAt))
    .limit(50);

  // Получаем usage records для credits
  const usageResults = await db.select().from(usageRecords)
    .where(eq(usageRecords.userId, user.id));
  
  const usageMap = new Map(usageResults.map(u => [u.videoTaskId, u.creditsUsed]));
  console.log('usageResults count:', usageResults.length, 'sample:', usageResults[0]);

  const all = [
    ...videoResults.map(v => ({ 
      id: v.id,
      type: 'video',
      model: v.model,
      prompt: v.prompt,
      status: v.status,
      createdAt: v.createdAt,
      resultVideoUrl: v.resultVideoUrl,
      creditsUsed: usageMap.get(v.id) || 0
    })),
    ...imageResults.map(i => ({ 
      id: i.id,
      type: 'image',
      model: i.model,
      prompt: i.prompt,
      status: i.status,
      createdAt: i.createdAt,
      resultImageUrls: i.resultImageUrls,
      creditsUsed: 0 // TODO: добавить когда будет image_task_id в usage_records
    }))
  ].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

  return { success: true, data: all };
});
