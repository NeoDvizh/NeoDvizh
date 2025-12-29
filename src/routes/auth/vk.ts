import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { db } from '../../shared/lib/database';
import { users, loginHistory } from '../../entities/user/schema';
import { eq, or } from 'drizzle-orm';
import { env } from '../../shared/config/env';
import { ulid } from 'ulid';
import * as crypto from 'crypto';

async function getVkUserInfo(accessToken: string) {
  const res = await fetch('https://api.vk.ru/method/users.get?v=5.199&fields=photo_200,first_name,last_name', {
    headers: { 'Authorization': `Bearer ${accessToken}` }
  });
  const data = await res.json();
  console.log('VK API response:', JSON.stringify(data));
  return data.response?.[0] || null;
}

export const vkAuthRoutes = new Elysia({ prefix: '/auth/vk' })
  .use(jwt({ name: 'jwt', secret: env.JWT_ACCESS_SECRET, exp: env.JWT_ACCESS_EXPIRES_IN }))
  .post('/callback', async ({ body, jwt, request }) => {
    const { token } = body as any;
    console.log('VK callback, user_id:', token?.user_id);

    if (!token?.access_token || !token?.user_id) {
      return { success: false, error: 'Неверные данные авторизации' };
    }

    const vkId = String(token.user_id);
    let name = null;
    let avatarUrl = null;

    // Получаем доп данные через VK API
    const apiUser = await getVkUserInfo(token.access_token);
    if (apiUser) {
      name = [apiUser.first_name, apiUser.last_name].filter(Boolean).join(' ');
      avatarUrl = apiUser.photo_200;
    }

    const conditions = [eq(users.vkId, vkId)];
    let [user] = await db.select().from(users).where(or(...conditions)).limit(1);

    if (user) {
      await db.update(users).set({ avatarUrl: avatarUrl || user.avatarUrl }).where(eq(users.id, user.id));
    } else {
      [user] = await db.insert(users).values({
        id: ulid(),
        email: `vk${vkId}@vk.local`,
        passwordHash: crypto.randomBytes(32).toString('hex'),
        name,
        avatarUrl,
        vkId,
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

    console.log('VK auth success, user:', user.id);

    return {
      success: true,
      data: {
        user: { id: user.id, name: user.name, email: user.email, balance: user.balance },
        tokens: { accessToken, refreshToken }
      }
    };
  })
  .get('/callback', async ({ query, set }) => {
    const { code, device_id } = query as { code?: string; device_id?: string };
    if (!code) {
      set.redirect = '/login?error=vk_auth_failed';
      return;
    }
    set.redirect = `/login?vk_code=${code}&device_id=${device_id || ''}`;
  });
