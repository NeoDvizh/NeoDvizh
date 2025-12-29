import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { db } from '../../shared/lib/database';
import { users, verificationCodes, loginHistory } from '../../entities/user/schema';
import { eq, and, gt } from 'drizzle-orm';
import { env } from '../../shared/config/env';
import { ulid } from 'ulid';
import * as crypto from 'crypto';

// Валидные коды СНГ
const CIS_CODES = ['+7', '+375', '+996', '+374', '+998', '+992', '+993'];

function validatePhone(phone: string): boolean {
  return CIS_CODES.some(code => phone.startsWith(code)) && phone.length >= 11;
}

function generateCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// SMSC.ru API
async function sendSMS(phone: string, code: string): Promise<boolean> {
  try {
    const params = new URLSearchParams({
      login: process.env.SMSC_LOGIN || '',
      psw: process.env.SMSC_PASSWORD || '',
      phones: phone,
      mes: `Код для входа в MoyAI: ${code}`,
      fmt: '3'
    });
    const res = await fetch(`https://smsc.ru/sys/send.php?${params}`);
    const data = await res.json();
    return !data.error;
  } catch (e) {
    console.error('SMS error:', e);
    return false;
  }
}

export const phoneAuthRoutes = new Elysia({ prefix: '/auth/phone' })
  .use(jwt({ name: 'jwt', secret: env.JWT_ACCESS_SECRET, exp: env.JWT_ACCESS_EXPIRES_IN }))

  // Запросить код на телефон
  .post('/request-code', async ({ body }) => {
    const { phone } = body as { phone: string };
    
    if (!validatePhone(phone)) {
      return { success: false, error: 'Неверный формат телефона. Поддерживаются только страны СНГ.' };
    }

    // Проверить rate limit (3 попытки за 10 минут)
    const recentCodes = await db.select().from(verificationCodes)
      .where(and(
        eq(verificationCodes.phone, phone),
        gt(verificationCodes.createdAt, new Date(Date.now() - 10 * 60 * 1000))
      ));
    
    if (recentCodes.length >= 3) {
      return { success: false, error: 'Слишком много попыток. Подождите 10 минут.' };
    }

    const code = generateCode();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 минут

    await db.insert(verificationCodes).values({
      phone,
      code,
      type: 'phone_auth',
      expiresAt
    });

    const sent = await sendSMS(phone, code);
    
    return { 
      success: sent, 
      message: sent ? 'Код отправлен' : 'Ошибка отправки SMS',
      // В dev режиме показываем код
      ...(process.env.NODE_ENV === 'development' && { devCode: code })
    };
  }, {
    body: t.Object({ phone: t.String() })
  })

  // Проверить код и войти/зарегистрироваться
  .post('/verify-code', async ({ body, jwt, request }) => {
    const { phone, code, name, password } = body as { phone: string; code: string; name?: string; password?: string };

    const [verification] = await db.select().from(verificationCodes)
      .where(and(
        eq(verificationCodes.phone, phone),
        eq(verificationCodes.code, code),
        eq(verificationCodes.type, 'phone_auth'),
        gt(verificationCodes.expiresAt, new Date())
      ))
      .limit(1);

    if (!verification) {
      return { success: false, error: 'Неверный или истекший код' };
    }

    // Удалить использованный код
    await db.delete(verificationCodes).where(eq(verificationCodes.id, verification.id));

    // Найти или создать пользователя
    let [user] = await db.select().from(users).where(eq(users.phone, phone)).limit(1);

    if (!user) {
      const id = ulid();
      const passwordHash = password ? await Bun.password.hash(password) : crypto.randomBytes(32).toString('hex');
      [user] = await db.insert(users).values({
        id,
        email: `${phone.replace(/\+/g, '')}@phone.local`,
        passwordHash: passwordHash,
        phone,
        phoneVerified: true,
        balance: 0,
      }).returning();
    } else {
      await db.update(users).set({ phoneVerified: true }).where(eq(users.id, user.id));
    }

    // Записать историю входа
    const ipAddress = request.headers.get('x-forwarded-for') || '';
    const userAgent = request.headers.get('user-agent') || '';
    await db.insert(loginHistory).values({ userId: user.id, ipAddress, userAgent });

    // Создать токены
    const accessToken = await jwt.sign({ sub: user.id, role: user.role });
    const refreshToken = crypto.randomBytes(32).toString('hex');

    return {
      success: true,
      data: {
        user: { id: user.id, phone: user.phone, name: user.name, role: user.role, balance: user.balance },
        tokens: { accessToken, refreshToken }
      }
    };
  }, {
    body: t.Object({ phone: t.String(), code: t.String(), name: t.Optional(t.String()), password: t.Optional(t.String()) })
  });
