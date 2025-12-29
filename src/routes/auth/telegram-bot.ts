import { Elysia } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { db } from '../../shared/lib/database';
import { users, loginHistory } from '../../entities/user/schema';
import { eq } from 'drizzle-orm';
import { env } from '../../shared/config/env';
import { ulid } from 'ulid';
import * as crypto from 'crypto';
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

export const telegramBotAuthRoutes = new Elysia({ prefix: '/auth/telegram-bot' })
  .use(jwt({ name: 'jwt', secret: env.JWT_ACCESS_SECRET, exp: env.JWT_ACCESS_EXPIRES_IN }))
  
  .get('/start', async () => {
    const token = crypto.randomBytes(16).toString('hex');
    await redis.setex(`tg_auth:${token}`, 300, JSON.stringify({ status: 'pending' }));
    return { 
      success: true, 
      token,
      botUrl: `https://t.me/Moyai_auth_bot?start=${token}`
    };
  })
  
  .get('/status/:token', async ({ params, jwt, request }) => {
    const data = await redis.get(`tg_auth:${params.token}`);
    if (!data) return { success: false, status: 'expired' };
    
    const auth = JSON.parse(data);
    if (auth.status !== 'confirmed' || !auth.telegramId) {
      return { success: true, status: 'pending' };
    }
    
    const telegramId = auth.telegramId;
    let [user] = await db.select().from(users).where(eq(users.telegramId, telegramId)).limit(1);
    
    if (!user) {
      [user] = await db.insert(users).values({
        id: ulid(),
        email: `tg${telegramId}@telegram.local`,
        passwordHash: crypto.randomBytes(32).toString('hex'),
        telegramId,
        name: auth.firstName || null,
        balance: 0,
      }).returning();
    }
    
    await db.insert(loginHistory).values({
      userId: user.id,
      ipAddress: request.headers.get('x-forwarded-for') || '',
      userAgent: request.headers.get('user-agent') || ''
    });
    
    const accessToken = await jwt.sign({ sub: user.id, role: user.role });
    const refreshToken = crypto.randomBytes(32).toString('hex');
    
    await redis.del(`tg_auth:${params.token}`);
    
    return {
      success: true,
      status: 'confirmed',
      data: {
        user: { id: user.id, name: user.name, telegramId: user.telegramId, balance: user.balance },
        tokens: { accessToken, refreshToken }
      }
    };
  });
