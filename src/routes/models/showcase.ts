import { Elysia } from 'elysia';
import { db } from '../../shared/lib/database';
import { providerModels } from '../../entities/providers/schema';
import { eq, sql, asc } from 'drizzle-orm';

export const showcaseRoutes = new Elysia({ prefix: '/models/showcase' })
  .get('/images', async () => {
    const models = await db.select({
      versionModel: providerModels.versionModel,
      marketModel: providerModels.marketModel,
      shortDescription: providerModels.shortDescription,
      longDescription: providerModels.longDescription,
      previewImage: providerModels.previewImage,
      minPrice: sql<number>`MIN(${providerModels.userPrice})`,
      generationTypes: sql<string[]>`array_agg(DISTINCT ${providerModels.generationType})`,
    })
    .from(providerModels)
    .where(sql`${providerModels.modelType} = 'image' AND ${providerModels.isActive} = true`)
    .groupBy(providerModels.versionModel, providerModels.marketModel, providerModels.shortDescription, providerModels.longDescription, providerModels.previewImage)
    .orderBy(asc(sql`MIN(${providerModels.userPrice})`));
    return { success: true, data: models };
  })
  .get('/videos', async () => {
    const models = await db.select({
      versionModel: providerModels.versionModel,
      marketModel: providerModels.marketModel,
      shortDescription: providerModels.shortDescription,
      longDescription: providerModels.longDescription,
      previewImage: providerModels.previewImage,
      minPrice: sql<number>`MIN(${providerModels.userPrice})`,
      generationTypes: sql<string[]>`array_agg(DISTINCT ${providerModels.generationType})`,
    })
    .from(providerModels)
    .where(sql`${providerModels.modelType} = 'video' AND ${providerModels.isActive} = true`)
    .groupBy(providerModels.versionModel, providerModels.marketModel, providerModels.shortDescription, providerModels.longDescription, providerModels.previewImage)
    .orderBy(asc(sql`MIN(${providerModels.userPrice})`));
    return { success: true, data: models };
  })
  .put('/:versionModel', async ({ params, body }) => {
    const data = body as any;
    await db.update(providerModels)
      .set({
        previewImage: data.previewImage,
        shortDescription: data.shortDescription,
        longDescription: data.longDescription,
      })
      .where(eq(providerModels.versionModel, decodeURIComponent(params.versionModel)));
    return { success: true };
  });
