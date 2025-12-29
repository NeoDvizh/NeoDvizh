import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { bearer } from '@elysiajs/bearer';
import { env } from '../../../shared/config/env';
import { validateUser } from '../../../features/auth/service';
import {
  getAllProviders,
  createProvider,
  updateProvider,
  deleteProvider,
  findProviderById,
  findProviderByName,
} from '../../../entities/providers/repository';
import {
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../shared/lib/errors';

// Admin auth middleware
const adminProvidersAuth = (app: Elysia) =>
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

export const providersRoutes = new Elysia({ prefix: '/admin' })
  .use(adminProvidersAuth)
  .get('/providers', async () => {
    const providers = await getAllProviders();
    return { success: true, data: providers };
  })
  .get('/providers/:id', async ({ params }) => {
    const provider = await findProviderById(params.id);
    if (!provider) throw new NotFoundError('Provider not found');
    return { success: true, data: provider };
  })
  .post('/providers', async ({ body }) => {
    const data = body as any;
    const existing = await findProviderByName(data.name);
    if (existing) throw new ValidationError('Provider with this name already exists');
    const provider = await createProvider(data);
    return { success: true, data: provider };
  })
  .put('/providers/:id', async ({ params, body }) => {
    const existing = await findProviderById(params.id);
    if (!existing) throw new NotFoundError('Provider not found');
    const provider = await updateProvider(params.id, body as any);
    return { success: true, data: provider };
  })
  .delete('/providers/:id', async ({ params }) => {
    const existing = await findProviderById(params.id);
    if (!existing) throw new NotFoundError('Provider not found');
    await deleteProvider(params.id);
    return { success: true, message: 'Provider deleted' };
  });
