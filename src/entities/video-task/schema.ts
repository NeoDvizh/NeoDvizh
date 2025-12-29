import { 
  pgTable, 
  text, 
  timestamp, 
  varchar,
  integer,
  boolean,
  pgEnum,
  jsonb
} from 'drizzle-orm/pg-core';
import { users } from '../user/schema';

// Enums
export const videoStatusEnum = pgEnum('video_status', ['queued', 'processing', 'completed', 'failed', 'cancelled']);
export const aspectRatioEnum = pgEnum('aspect_ratio', ['16:9', '9:16', '1:1', '4:3', '3:4', 'auto']);
export const kieAiModelEnum = pgEnum('kie_ai_model', [
  'veo2', 'veo3', 'veo3_fast', 'veo3_1', 'veo3_1_fast',
  'sora2', 'sora2-pro', 'sora-2-pro-storyboard',
  'runway', 'grok', 'grok-i2v',
  
  // Seedance модели (новый формат из provider_models)
  'seedance-v1-lite-480p-5s',
  'seedance-v1-lite-480p-10s',
  'seedance-v1-lite-720p-5s',
  'seedance-v1-lite-720p-10s',
  'seedance-v1-lite-1080p-5s',
  'seedance-v1-lite-1080p-10s',
  'seedance-v1-pro-480p-5s',
  'seedance-v1-pro-480p-10s',
  'seedance-v1-pro-720p-5s',
  'seedance-v1-pro-720p-10s',
  'seedance-v1-pro-1080p-5s',
  'seedance-v1-pro-1080p-10s',
  'seedance-v1-fast-720p-5s',
  'seedance-v1-fast-720p-10s',
  'seedance-v1-fast-1080p-5s',
  'seedance-v1-fast-1080p-10s',
  
  // Wan 2.6 модели
  'wan2.6-720p-5s',
  'wan2.6-720p-10s',
  'wan2.6-720p-15s',
  'wan2.6-1080p-5s',
  'wan2.6-1080p-10s',
  'wan2.6-1080p-15s',
  'wan2.6-text-to-video',
  'wan2.6-image-to-video',
  
  // Kling 2.6 модели
  'kling2.6-hd-5s',
  'kling2.6-hd-10s',
  'kling2.6-hd-5s-audio',
  'kling2.6-hd-10s-audio',
  'kling2.6-text-to-video',
  'kling2.6-image-to-video',
  'kling2.6-text-to-video-audio',
]);
export const videoQualityEnum = pgEnum('video_quality', ['720p', '1080p']);

// Video Tasks Table
export const videoTasks = pgTable('video_tasks', {
  id: varchar('id', { length: 26 }).primaryKey(),
  userId: varchar('user_id', { length: 26 }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  // KIE AI Task Info
  kieTaskId: varchar('kie_task_id', { length: 64 }),
  model: kieAiModelEnum('model').notNull().default('veo3_1'),
  
  // Input
  prompt: text('prompt').notNull(),
  aspectRatio: aspectRatioEnum('aspect_ratio').notNull().default('16:9'),
  requestedDuration: varchar('requested_duration', { length: 10 }).default('5'), // Requested video duration in seconds
  requestedQuality: videoQualityEnum('requested_quality').default('720p'), // Runway quality option
  removeWatermark: boolean('remove_watermark').notNull().default(true),
  imageUrls: jsonb('image_urls').$type<string[]>(), // For image-to-video (array of URLs)
  
  // Status
  status: videoStatusEnum('status').notNull().default('queued'),
  progress: integer('progress').default(0),
  errorMessage: text('error_message'),
  errorCode: varchar('error_code', { length: 50 }),
  retryCount: integer('retry_count').default(0),
  
  // Result
  resultVideoUrl: text('result_video_url'),
  resultThumbnailUrl: text('result_thumbnail_url'),
  storedVideoPath: text('stored_video_path'),
  storedThumbnailPath: text('stored_thumbnail_path'),
  resultDuration: integer('result_duration'), // Actual result duration in seconds
  width: integer('width'),
  height: integer('height'),
  fileSize: integer('file_size'), // in bytes
  
  // Metadata
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  
  // Notifications
  notifyOnComplete: boolean('notify_on_complete').default(true),
  notifiedAt: timestamp('notified_at'),
  
  // Timing
  queuedAt: timestamp('queued_at').notNull().defaultNow(),
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),
  
  // Timestamps
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export type VideoTask = typeof videoTasks.$inferSelect;
export type NewVideoTask = typeof videoTasks.$inferInsert;
