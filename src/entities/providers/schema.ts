import { pgTable, uuid, varchar, text, boolean, integer, timestamp, jsonb } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const apiProviders = pgTable('api_providers', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull().unique(),
  displayName: varchar('display_name', { length: 255 }).notNull(),
  apiKey: text('api_key').notNull(),
  apiSecretKey: text('api_secret_key'),
  baseUrl: text('base_url').notNull(),
  isActive: boolean('is_active').default(true),
  priority: integer('priority').default(100),
  rateLimitPerMinute: integer('rate_limit_per_minute').default(60),
  rateLimitPerDay: integer('rate_limit_per_day').default(1000),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const providerModels = pgTable('provider_models', {
  id: uuid('id').primaryKey().defaultRandom(),
  providerId: uuid('provider_id').references(() => apiProviders.id).notNull(),
  modelName: varchar('model_name', { length: 255 }).notNull(),
  modelType: varchar('model_type', { length: 50 }).notNull(),
  marketModel: varchar('market_model', { length: 100 }),
  versionModel: varchar('version_model', { length: 100 }),
  model: varchar('model', { length: 100 }),
  generationType: varchar('generation_type', { length: 50 }),
  resolution: varchar('resolution', { length: 50 }),
  duration: varchar('duration', { length: 50 }),
  hasAudio: boolean('has_audio').default(false),
  tokensCount: integer('tokens_count'),
  priceUsd: text('price_usd'),
  priceRub: text('price_rub'),
  userPrice: integer('user_price'),
  previewImage: text('preview_image'),
  shortDescription: text('short_description'),
  longDescription: text('long_description'),
  isActive: boolean('is_active').default(true),
  isPriority: boolean('is_priority').default(false),
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const providerTransactions = pgTable('provider_transactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  providerId: uuid('provider_id').references(() => apiProviders.id).notNull(),
  transactionType: varchar('transaction_type', { length: 50 }).notNull(),
  amount: text('amount').notNull(),
  currency: varchar('currency', { length: 3 }).default('USD'),
  description: text('description'),
  referenceId: varchar('reference_id', { length: 255 }),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const generationLogs = pgTable('generation_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id'),
  providerId: uuid('provider_id').references(() => apiProviders.id),
  modelId: uuid('model_id').references(() => providerModels.id),
  prompt: text('prompt').notNull(),
  generationType: varchar('generation_type', { length: 50 }).notNull(),
  tokensUsed: integer('tokens_used'),
  cost: text('cost'),
  status: varchar('status', { length: 50 }).notNull(),
  responseData: jsonb('response_data'),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at').defaultNow(),
  completedAt: timestamp('completed_at'),
});

export const providerRelations = relations(apiProviders, ({ many }) => ({
  models: many(providerModels),
  transactions: many(providerTransactions),
  generationLogs: many(generationLogs),
}));

export const modelRelations = relations(providerModels, ({ one }) => ({
  provider: one(apiProviders, {
    fields: [providerModels.providerId],
    references: [apiProviders.id],
  }),
}));

export const pricesBackup = pgTable('prices_backup', {
  id: uuid('id').primaryKey().defaultRandom(),
  backupDate: timestamp('backup_date').notNull().defaultNow(),
  data: jsonb('data').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});
