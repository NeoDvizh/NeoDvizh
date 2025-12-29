import { Elysia } from 'elysia';
import { getAllTariffs } from '../../entities/user/repository';

export const tariffRoutes = new Elysia({ prefix: '/tariffs' })
  .get('/', async () => {
    const tariffs = await getAllTariffs();
    return { success: true, data: tariffs };
  });
