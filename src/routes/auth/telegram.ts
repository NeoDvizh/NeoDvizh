import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { db } from '../../shared/lib/database';
import { users, loginHistory } from '../../entities/user/schema';
import { eq, or } from 'drizzle-orm';
import { env } from '../../shared/config/env';
import { ulid } from 'ulid';
import * as crypto from 'crypto';

function verifyTelegramAuth(data: any, botToken: string): boolean {
  const { hash, ...rest } = data;
  const checkString = Object.keys(rest).sort().map(k => `${k}=${rest[k]}`).join('\n');
  const secretKey = crypto.createHash('sha256').update(botToken).digest();
  return crypto.createHmac('sha256', secretKey).update(checkString).digest('hex') === hash;
}

export const telegramAuthRoutes = new Elysia({ prefix: '/auth/telegram' })
  .use(jwt({ name: 'jwt', secret: env.JWT_ACCESS_SECRET, exp: env.JWT_ACCESS_EXPIRES_IN }))
  
  .post('/callback', async ({ body, jwt, request }) => {
    const data = body as any;
    const botToken = process.env.TELEGRAM_BOT_TOKEN || '';
    if (!botToken) return { success: false, error: 'Telegram не настроен' };
    if (!verifyTelegramAuth(data, botToken)) return { success: false, error: 'Неверная подпись' };

    const telegramId = String(data.id);
    const name = data.first_name + (data.last_name ? ` ${data.last_name}` : '');
    const avatarUrl = data.photo_url || null;

    // Ищем по telegramId
    let [user] = await db.select().from(users).where(eq(users.telegramId, telegramId)).limit(1);

    if (user) {
      // Обновляем данные
      await db.update(users).set({ avatarUrl: avatarUrl || user.avatarUrl }).where(eq(users.id, user.id));
    } else {
      // Создаём нового
      [user] = await db.insert(users).values({
        id: ulid(),
        email: `tg${telegramId}@telegram.local`,
        passwordHash: crypto.randomBytes(32).toString('hex'),
        telegramId,
        name,
        avatarUrl,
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

    return {
      success: true,
      data: {
        user: { id: user.id, name: user.name, telegramId: user.telegramId, balance: user.balance },
        tokens: { accessToken, refreshToken }
      }
    };
  })
  
  .get('/widget-data', () => ({ botUsername: process.env.TELEGRAM_BOT_USERNAME || 'Moyai_auth_bot' }));
