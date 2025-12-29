import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { bearer } from '@elysiajs/bearer';
import { env } from '../../shared/config/env';
import { validateUser } from '../../features/auth/service';
import { getAllPromoCodes, createPromoCode, deletePromoCode, updatePromoCode } from '../../entities/promo-code/repository';
import { db } from '../../shared/lib/database';
import { tariffs } from '../../entities/user/schema';
import { UnauthorizedError, ForbiddenError } from '../../shared/lib/errors';

const adminAuth = (app: Elysia) =>
  app
    .use(bearer())
    .use(jwt({ name: 'jwt', secret: env.JWT_ACCESS_SECRET }))
    .derive(async ({ bearer, jwt }) => {
      if (!bearer) throw new UnauthorizedError('Missing authorization token');
      const payload = await jwt.verify(bearer);
      if (!payload || typeof payload !== 'object') throw new UnauthorizedError('Invalid token');
      const user = await validateUser({ id: (payload as any).id, email: (payload as any).email || '', role: (payload as any).role || 'user' });
      if (user.role !== 'admin' && user.role !== 'superadmin') throw new ForbiddenError('Admin access required');
      return { admin: user };
    });

export const promocodesRoutes = new Elysia({ prefix: '/admin/promocodes' })
  .use(adminAuth)
  .get('/', async () => {
    const promos = await getAllPromoCodes();
    const allTariffs = await db.select().from(tariffs);
    const tariffMap = Object.fromEntries(allTariffs.map(t => [t.id, t.name]));
    return {
      success: true,
      data: promos.map(p => ({
        id: p.id, code: p.code, type: p.type, value: p.value, discountType: p.discountType,
        tariffId: p.tariffId, tariffName: p.tariffId ? tariffMap[p.tariffId] : null,
        usageLimit: p.maxUses, usedCount: p.currentUses || 0,
        expiresAt: p.validUntil?.toISOString() || null, isActive: p.isActive,
        createdAt: p.createdAt?.toISOString(),
      }))
    };
  })
  .post('/', async ({ body }) => {
    const promo = await createPromoCode({
      code: body.code.toUpperCase(), type: body.type, value: body.value,
      discountType: body.type === 'discount' ? 'percent' : null,
      tariffId: body.tariffId || null, maxUses: body.usageLimit || null,
      validUntil: body.expiresAt ? new Date(body.expiresAt) : null,
    });
    return { success: true, data: promo };
  }, { body: t.Object({ code: t.String(), type: t.Union([t.Literal('bonus_tokens'), t.Literal('discount')]), value: t.Number(), tariffId: t.Optional(t.Nullable(t.String())), usageLimit: t.Optional(t.Nullable(t.Number())), expiresAt: t.Optional(t.Nullable(t.String())) }) })
  .patch('/:id', async ({ params, body }) => {
    const data: any = {};
    if (body.isActive !== undefined) data.isActive = body.isActive;
    if (body.validUntil !== undefined) data.validUntil = body.validUntil ? new Date(body.validUntil) : null;
    const promo = await updatePromoCode(params.id, data);
    return { success: true, data: promo };
  }, { body: t.Object({ isActive: t.Optional(t.Boolean()), validUntil: t.Optional(t.Nullable(t.String())) }) })
  .delete('/:id', async ({ params }) => {
    await deletePromoCode(params.id);
    return { success: true };
  });
