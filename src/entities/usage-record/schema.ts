import { 
  pgTable, 
  text, 
  timestamp, 
  varchar,
  integer
} from 'drizzle-orm/pg-core';
import { users } from '../user/schema';
import { videoTasks } from '../video-task/schema';

// Usage Records Table
export const usageRecords = pgTable('usage_records', {
  id: varchar('id', { length: 26 }).primaryKey(),
  userId: varchar('user_id', { length: 26 }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  videoTaskId: varchar('video_task_id', { length: 26 }).references(() => videoTasks.id, { onDelete: 'set null' }),
  
  // Usage info
  action: varchar('action', { length: 50 }).notNull(), // 'video_generation', 'download', etc.
  creditsUsed: integer('credits_used').notNull().default(1),
  
  // Metadata
  metadata: text('metadata'), // JSON string for additional info
  
  // Timestamps
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export type UsageRecord = typeof usageRecords.$inferSelect;
export type NewUsageRecord = typeof usageRecords.$inferInsert;
