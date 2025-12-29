import { Elysia, t } from 'elysia';
import { db } from '../../shared/lib/database';
import { providerModels, apiProviders, pricesBackup } from '../../entities/providers/schema';
import { eq, desc } from 'drizzle-orm';

export const pricesRoutes = new Elysia({ prefix: '/admin/prices' })
  .get('/', async () => {
    const prices = await db.select({
      id: providerModels.id,
      modelName: providerModels.modelName,
      modelType: providerModels.modelType,
      marketModel: providerModels.marketModel,
      versionModel: providerModels.versionModel,
      model: providerModels.model,
      generationType: providerModels.generationType,
      resolution: providerModels.resolution,
      duration: providerModels.duration,
      hasAudio: providerModels.hasAudio,
      tokensCount: providerModels.tokensCount,
      priceUsd: providerModels.priceUsd,
      priceRub: providerModels.priceRub,
      userPrice: providerModels.userPrice,
      isPriority: providerModels.isPriority,
      isActive: providerModels.isActive,
      providerId: providerModels.providerId,
      providerName: apiProviders.displayName,
    })
    .from(providerModels)
    .leftJoin(apiProviders, eq(providerModels.providerId, apiProviders.id))
    .orderBy(providerModels.marketModel, providerModels.versionModel);
    return { data: prices };
  })

  .get('/providers', async () => {
    const providers = await db.select().from(apiProviders).where(eq(apiProviders.isActive, true));
    return { data: providers };
  })

  .post('/', async ({ body }) => {
    const data = body as any;
    const [newModel] = await db.insert(providerModels).values({
      modelName: data.modelName,
      modelType: data.modelType,
      marketModel: data.marketModel,
      versionModel: data.versionModel,
      model: data.model,
      generationType: data.generationType,
      providerId: data.providerId,
      resolution: data.resolution,
      duration: data.duration,
      hasAudio: data.hasAudio || false,
      tokensCount: data.tokensCount,
      priceUsd: data.priceUsd,
      priceRub: data.priceRub,
      userPrice: data.userPrice,
      previewImage: data.previewImage,
      shortDescription: data.shortDescription,
      isPriority: data.isPriority || false,
      isActive: true,
    }).returning();
    return { data: newModel };
  })

  .put('/:id', async ({ params, body }) => {
    const data = body as any;
    const [updated] = await db.update(providerModels)
      .set({
        modelName: data.modelName,
        modelType: data.modelType,
        marketModel: data.marketModel,
        versionModel: data.versionModel,
        model: data.model,
        generationType: data.generationType,
        providerId: data.providerId,
        resolution: data.resolution,
        duration: data.duration,
        hasAudio: data.hasAudio,
        tokensCount: data.tokensCount,
        priceUsd: data.priceUsd,
        priceRub: data.priceRub,
        userPrice: data.userPrice,
      previewImage: data.previewImage,
      shortDescription: data.shortDescription,
        isPriority: data.isPriority,
        updatedAt: new Date(),
      })
      .where(eq(providerModels.id, params.id))
      .returning();
    return { data: updated };
  })

  .delete('/:id', async ({ params }) => {
    await db.delete(providerModels).where(eq(providerModels.id, params.id));
    return { success: true };
  })

  .post('/priority/:id', async ({ params }) => {
    const model = await db.select().from(providerModels).where(eq(providerModels.id, params.id)).limit(1);
    if (!model[0]) return { error: 'Model not found' };
    await db.update(providerModels).set({ isPriority: false }).where(eq(providerModels.modelName, model[0].modelName));
    await db.update(providerModels).set({ isPriority: true }).where(eq(providerModels.id, params.id));
    return { success: true };
  })

  .post('/backup', async () => {
    const prices = await db.select().from(providerModels);
    const backups = await db.select().from(pricesBackup).orderBy(desc(pricesBackup.backupDate));
    if (backups.length >= 7) {
      for (const b of backups.slice(6)) {
        await db.delete(pricesBackup).where(eq(pricesBackup.id, b.id));
      }
    }
    const [backup] = await db.insert(pricesBackup).values({ data: prices }).returning();
    return { data: backup };
  })

  .get('/backups', async () => {
    const backups = await db.select({ id: pricesBackup.id, backupDate: pricesBackup.backupDate })
      .from(pricesBackup).orderBy(desc(pricesBackup.backupDate));
    return { data: backups };
  })

  .post('/restore/:id', async ({ params }) => {
    const [backup] = await db.select().from(pricesBackup).where(eq(pricesBackup.id, params.id));
    if (!backup) return { error: 'Backup not found' };
    await db.delete(providerModels);
    for (const item of backup.data as any[]) {
      await db.insert(providerModels).values(item);
    }
    return { success: true };
  });
