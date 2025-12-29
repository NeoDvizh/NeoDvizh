import {
  pgTable,
  text,
  timestamp,
  varchar,
  integer,
  pgEnum,
  jsonb
} from 'drizzle-orm/pg-core';
import { users } from '../user/schema';

export const imageStatusEnum = pgEnum('image_status', ['queued', 'processing', 'completed', 'failed', 'cancelled']);
export const imageAspectRatioEnum = pgEnum('image_aspect_ratio', ['1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', 'auto']);
export const imageOperationEnum = pgEnum('image_operation', ['text-to-image', 'image-to-image', 'upscale', 'remove-background', 'edit']);
export const imageModelEnum = pgEnum('image_model', [
  'bytedance/seedream-v4-text-to-image',
  'flux-2/pro-text-to-image',
  'google/imagen4',
  'google/imagen4-ultra',
  'google/imagen4-fast',
  'grok-imagine/text-to-image',
  'qwen/text-to-image',
  'flux-2/pro-image-to-image',
  'bytedance/seedream-v4-edit',
  'topaz/image-upscale',
  'recraft/crisp-upscale',
  'grok-imagine/upscale',
  'recraft/remove-background'
]);
export const imageResolutionEnum = pgEnum('image_resolution', ['1K', '2K', '4K']);

export const imageTasks = pgTable('image_tasks', {
  id: varchar('id', { length: 26 }).primaryKey(),
  userId: varchar('user_id', { length: 26 }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  kieTaskId: varchar('kie_task_id', { length: 64 }),
  providerName: varchar('provider_name', { length: 50 }).default('kie_ai'),
  model: imageModelEnum('model').notNull().default('bytedance/seedream-v4-text-to-image'),
  operation: imageOperationEnum('operation').notNull().default('text-to-image'),
  prompt: text('prompt'),
  negativePrompt: text('negative_prompt'),
  aspectRatio: imageAspectRatioEnum('aspect_ratio').default('1:1'),
  resolution: imageResolutionEnum('resolution').default('1K'),
  numImages: integer('num_images').default(1),
  inputImageUrls: jsonb('input_image_urls').$type<string[]>(),
  upscaleFactor: varchar('upscale_factor', { length: 2 }),
  seed: integer('seed'),
  status: imageStatusEnum('status').notNull().default('queued'),
  progress: integer('progress').default(0),
  errorMessage: text('error_message'),
  errorCode: varchar('error_code', { length: 50 }),
  retryCount: integer('retry_count').default(0),
  resultImageUrls: jsonb('result_image_urls').$type<string[]>(),
  storedImagePaths: jsonb('stored_image_paths').$type<string[]>(),
  width: integer('width'),
  height: integer('height'),
  fileSize: integer('file_size'),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  queuedAt: timestamp('queued_at').notNull().defaultNow(),
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export type ImageTask = typeof imageTasks.$inferSelect;
export type NewImageTask = typeof imageTasks.$inferInsert;
