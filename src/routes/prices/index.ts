import { Elysia, t } from 'elysia';
import { getModelPrice } from '../../entities/providers/repository';

export const priceCalculateRoutes = new Elysia({ prefix: '/prices' })
  .post('/calculate', async ({ body }) => {
    const price = await getModelPrice(body.model, body.resolution);
    return { success: true, data: { price, model: body.model, resolution: body.resolution } };
  }, {
    body: t.Object({
      model: t.String(),
      resolution: t.Optional(t.String()),
    })
  })
  .get('/model/:modelName', async ({ params, query }) => {
    const price = await getModelPrice(params.modelName, query.resolution);
    return { success: true, data: { price, model: params.modelName, resolution: query.resolution } };
  }, {
    query: t.Object({ resolution: t.Optional(t.String()) })
  });
