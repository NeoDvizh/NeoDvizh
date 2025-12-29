import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { bearer } from '@elysiajs/bearer';
import { env } from '../../shared/config/env';
import { validateUser } from '../../features/auth/service';
import { createYookassaPayment, processYookassaWebhook, checkPaymentStatus } from '../../features/payment';
import { findTariffById } from '../../entities/user/repository';
import { findValidPromoCode, incrementPromoCodeUsage } from '../../entities/promo-code/repository';
import { UnauthorizedError } from '../../shared/lib/errors';

const authDecorator = (app: Elysia) =>
  app
    .use(bearer())
    .use(jwt({ name: 'jwt', secret: env.JWT_ACCESS_SECRET }))
    .derive(async ({ bearer, jwt }) => {
      if (!bearer) throw new UnauthorizedError('Missing authorization token');
      const payload = await jwt.verify(bearer);
      if (!payload || typeof payload !== 'object') throw new UnauthorizedError('Invalid token');
      const user = await validateUser({ id: (payload as any).id, email: (payload as any).email || '', role: (payload as any).role || 'user' });
      return { user };
    });

export const paymentRoutes = new Elysia({ prefix: '/payments' })
  .post('/webhook', async ({ body }) => {
    return await processYookassaWebhook(body);
  }, { body: t.Any() })
  .use(authDecorator)
  .post('/create', async ({ body, user }) => {
    const result = await createYookassaPayment(user.id, body.amount);
    return { success: true, data: result };
  }, { body: t.Object({ amount: t.Number({ minimum: 100, maximum: 100000 }) }) })
  .get('/status/:paymentId', async ({ params }) => {
    const status = await checkPaymentStatus(params.paymentId);
    return { success: true, data: { status } };
  }, { params: t.Object({ paymentId: t.String() }) });

export const subscriptionRoutes = new Elysia({ prefix: '/subscriptions' })
  .use(authDecorator)
  .post('/purchase', async ({ body, user }) => {
    const { tariffId, period, promoCode } = body;
    const tariff = await findTariffById(tariffId);
    if (!tariff) throw new Error('Tariff not found');

    let amount = period === 'year' ? tariff.priceYear : tariff.priceMonth;
    let bonusTokens = 0;
    let promoId: string | undefined;

    // Применяем промокод если есть
    if (promoCode) {
      const promo = await findValidPromoCode(promoCode);
      if (promo) {
        promoId = promo.id;
        if (promo.type === 'bonus_tokens') {
          bonusTokens = promo.value;
        } else if (promo.type === 'discount') {
          if (promo.discountType === 'percent') {
            amount = Math.round(amount * (100 - promo.value) / 100);
          } else {
            amount = Math.max(1, amount - promo.value);
          }
        }
        await incrementPromoCodeUsage(promo.id);
      }
    }

    const result = await createYookassaPayment(
      user.id,
      amount,
      `Подписка ${tariff.name} (${period === 'year' ? 'год' : 'месяц'})`,
      { tariffId, period, paymentType: 'subscription', promoId, bonusTokens }
    );

    return { success: true, data: result };
  }, {
    body: t.Object({
      tariffId: t.String(),
      period: t.Union([t.Literal('month'), t.Literal('year')]),
      promoCode: t.Optional(t.String())
    })
  });

// История платежей пользователя
paymentRoutes.get('/history', async ({ user }) => {
  const { db } = await import('../../shared/lib/database');
  const { payments } = await import('../../entities/payment/schema');
  const { eq, desc } = await import('drizzle-orm');
  
  const items = await db.select().from(payments)
    .where(eq(payments.userId, user.id))
    .orderBy(desc(payments.createdAt))
    .limit(50);
  
  return { success: true, data: items };
});
