import { 
  pgTable, 
  text, 
  timestamp, 
  varchar,
  boolean,
  jsonb
} from 'drizzle-orm/pg-core';
import { users } from '../user/schema';
import { aspectRatioEnum, kieAiModelEnum } from '../video-task/schema';

// Presets Table
export const presets = pgTable('presets', {
  id: varchar('id', { length: 26 }).primaryKey(),
  userId: varchar('user_id', { length: 26 }).references(() => users.id, { onDelete: 'cascade' }),
  
  // Preset info
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
  isSystem: boolean('is_system').notNull().default(false),
  isPublic: boolean('is_public').notNull().default(false),
  
  // Template values
  promptTemplate: text('prompt_template').notNull(),
  model: kieAiModelEnum('model').default('veo2'),
  aspectRatio: aspectRatioEnum('aspect_ratio').default('16:9'),
  duration: varchar('duration', { length: 10 }).default('5'),
  removeWatermark: boolean('remove_watermark').default(true),
  
  // Additional settings
  settings: jsonb('settings').$type<Record<string, unknown>>(),
  
  // Usage tracking
  usageCount: varchar('usage_count', { length: 20 }).default('0'),
  
  // Timestamps
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export type Preset = typeof presets.$inferSelect;
export type NewPreset = typeof presets.$inferInsert;
