import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { bearer } from '@elysiajs/bearer';
import { env } from '../../shared/config/env';
import { validateUser } from '../../features/auth/service';
import { findValidPromoCode } from '../../entities/promo-code/repository';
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

export const promoRoutes = new Elysia({ prefix: '/promo' })
  .use(authDecorator)
  .post('/validate', async ({ body }) => {
    const promo = await findValidPromoCode(body.code, body.tariffId);
    if (!promo) {
      return { success: false, error: { code: 'INVALID_PROMO', message: 'Промокод недействителен для этого тарифа' } };
    }
    return {
      success: true,
      data: {
        type: promo.type,
        value: promo.value,
        discountType: promo.discountType
      }
    };
  }, { body: t.Object({ code: t.String(), tariffId: t.Optional(t.String()) }) });
