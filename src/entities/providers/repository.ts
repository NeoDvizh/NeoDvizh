import { db } from '../../shared/lib/database';
import { 
  apiProviders, 
  providerModels, 
  providerTransactions, 
  generationLogs 
} from './schema';
import { eq, and, desc, sql, count, sum } from 'drizzle-orm';

// === PROVIDERS REPOSITORY ===

export async function getAllProviders() {
  return await db.select().from(apiProviders);
}

export async function getActiveProviders() {
  return await db.select().from(apiProviders).where(eq(apiProviders.isActive, true));
}

export async function findProviderById(id: string) {
  const providers = await db.select().from(apiProviders).where(eq(apiProviders.id, id));
  return providers[0] || null;
}

export async function findProviderByName(name: string) {
  const providers = await db.select().from(apiProviders).where(eq(apiProviders.name, name));
  return providers[0] || null;
}

export async function createProvider(data: {
  name: string;
  displayName: string;
  apiKey: string;
  apiSecretKey?: string;
  baseUrl: string;
  isActive?: boolean;
  priority?: number;
  rateLimitPerMinute?: number;
  rateLimitPerDay?: number;
}) {
  const result = await db.insert(apiProviders).values({
    ...data,
    isActive: data.isActive ?? true,
    priority: data.priority ?? 100,
    rateLimitPerMinute: data.rateLimitPerMinute ?? 60,
    rateLimitPerDay: data.rateLimitPerDay ?? 1000,
    createdAt: new Date(),
    updatedAt: new Date(),
  }).returning();
  return result[0];
}

export async function updateProvider(id: string, data: Partial<{
  name: string;
  displayName: string;
  apiKey: string;
  apiSecretKey: string;
  baseUrl: string;
  isActive: boolean;
  priority: number;
  rateLimitPerMinute: number;
  rateLimitPerDay: number;
}>) {
  const result = await db.update(apiProviders)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(apiProviders.id, id))
    .returning();
  return result[0];
}

export async function deleteProvider(id: string) {
  await db.delete(apiProviders).where(eq(apiProviders.id, id));
}

// === MODELS REPOSITORY ===

export async function getAllModels() {
  return await db.select({
    model: providerModels,
    provider: apiProviders,
  }).from(providerModels).leftJoin(apiProviders, eq(providerModels.providerId, apiProviders.id));
}

export async function getActiveModels() {
  return await db.select({
    model: providerModels,
    provider: apiProviders,
  }).from(providerModels)
    .leftJoin(apiProviders, eq(providerModels.providerId, apiProviders.id))
    .where(and(eq(providerModels.isActive, true), eq(apiProviders.isActive, true)));
}

export async function findModelById(id: string) {
  const models = await db.select().from(providerModels).where(eq(providerModels.id, id));
  return models[0] || null;
}

export async function createModel(data: {
  providerId: string;
  modelName: string;
  modelType: string;
  isActive?: boolean;
  pricePerToken?: string;
  pricePerRequest?: string;
  maxTokensPerRequest?: number;
  description?: string;
}) {
  const result = await db.insert(providerModels).values({
    ...data,
    isActive: data.isActive ?? true,
    createdAt: new Date(),
    updatedAt: new Date(),
  }).returning();
  return result[0];
}

export async function updateModel(id: string, data: Partial<{
  providerId: string;
  modelName: string;
  modelType: string;
  isActive: boolean;
  pricePerToken: string;
  pricePerRequest: string;
  maxTokensPerRequest: number;
  description: string;
}>) {
  const result = await db.update(providerModels)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(providerModels.id, id))
    .returning();
  return result[0];
}

export async function deleteModel(id: string) {
  await db.delete(providerModels).where(eq(providerModels.id, id));
}

// === TRANSACTIONS REPOSITORY ===

export async function getProviderTransactions(providerId: string) {
  return await db.select().from(providerTransactions)
    .where(eq(providerTransactions.providerId, providerId))
    .orderBy(desc(providerTransactions.createdAt));
}

export async function createTransaction(data: {
  providerId: string;
  transactionType: string;
  amount: string;
  currency?: string;
  description?: string;
  referenceId?: string;
  metadata?: any;
}) {
  const result = await db.insert(providerTransactions).values({
    ...data,
    currency: data.currency ?? 'USD',
    createdAt: new Date(),
  }).returning();
  return result[0];
}

// === GENERATION LOGS REPOSITORY ===

export async function logGeneration(data: {
  userId: string;
  providerId?: string;
  modelId?: string;
  prompt: string;
  generationType: string;
  tokensUsed?: number;
  cost?: string;
  status: string;
  responseData?: any;
  errorMessage?: string;
}) {
  const result = await db.insert(generationLogs).values({
    ...data,
    createdAt: new Date(),
    completedAt: data.status === 'completed' || data.status === 'failed' ? new Date() : null,
  }).returning();
  return result[0];
}

export async function getGenerationLogs(filters?: {
  providerId?: string;
  userId?: string;
  modelId?: string;
  status?: string;
  limit?: number;
}) {
  let query = db.select().from(generationLogs);
  
  if (filters?.providerId) {
    query = query.where(eq(generationLogs.providerId, filters.providerId));
  }
  if (filters?.userId) {
    query = query.where(eq(generationLogs.userId, filters.userId));
  }
  if (filters?.modelId) {
    query = query.where(eq(generationLogs.modelId, filters.modelId));
  }
  if (filters?.status) {
    query = query.where(eq(generationLogs.status, filters.status));
  }
  
  return await query.orderBy(desc(generationLogs.createdAt)).limit(filters?.limit ?? 50);
}

// === STATISTICS ===

export async function getProviderStats(providerId: string) {
  const logs = await db.select({
    totalCount: count(),
    successfulCount: sql<number>`SUM(CASE WHEN ${generationLogs.status} = 'completed' THEN 1 ELSE 0 END)`,
    failedCount: sql<number>`SUM(CASE WHEN ${generationLogs.status} = 'failed' THEN 1 ELSE 0 END)`,
    totalCost: sum(generationLogs.cost),
    totalTokens: sum(generationLogs.tokensUsed),
  }).from(generationLogs).where(eq(generationLogs.providerId, providerId));
  
  const stats = logs[0];
  const totalGenerations = Number(stats.totalCount) || 0;
  const successfulGenerations = Number(stats.successfulCount) || 0;
  const failedGenerations = Number(stats.failedCount) || 0;
  const totalCost = Number(stats.totalCost) || 0;
  const totalTokens = Number(stats.totalTokens) || 0;
  
  return {
    totalGenerations,
    successfulGenerations,
    failedGenerations,
    successRate: totalGenerations > 0 ? (successfulGenerations / totalGenerations) * 100 : 0,
    totalCost,
    totalTokens,
  };
}

// Get best active provider for type (by priority)
export async function getBestProviderForType(modelType: string) {
  const results = await db.select({
    model: providerModels,
    provider: apiProviders,
  }).from(providerModels)
    .leftJoin(apiProviders, eq(providerModels.providerId, apiProviders.id))
    .where(and(
      eq(providerModels.isActive, true),
      eq(apiProviders.isActive, true),
      eq(providerModels.modelType, modelType)
    ))
    .orderBy(apiProviders.priority);
  
  return results[0] || null;
}

// Get model price by model name and resolution
export async function getModelPrice(modelName: string, resolution?: string): Promise<number> {
  const conditions = [eq(providerModels.modelName, modelName)];
  if (resolution) {
    conditions.push(eq(providerModels.resolution, resolution));
  }
  
  const results = await db.select({ userPrice: providerModels.userPrice })
    .from(providerModels)
    .where(and(...conditions))
    .limit(1);
  
  return results[0]?.userPrice ?? 1;
}

// Get model by name and resolution
export async function findModelByNameAndResolution(modelName: string, resolution?: string) {
  const conditions = [eq(providerModels.modelName, modelName), eq(providerModels.isActive, true)];
  if (resolution) {
    conditions.push(eq(providerModels.resolution, resolution));
  }
  
  const results = await db.select().from(providerModels).where(and(...conditions)).limit(1);
  return results[0] || null;
}
