import { 
  pgTable, 
  text, 
  timestamp, 
  varchar,
  jsonb,
  pgEnum
} from 'drizzle-orm/pg-core';
import { users } from '../user/schema';

// Admin Action Types
export const adminActionEnum = pgEnum('admin_action', [
  'user_disabled',
  'user_enabled',
  'user_credits_modified',
  'user_role_changed',
  'video_task_retry',
  'video_task_force_complete',
  'system_setting_changed',
]);

// Admin Logs Table
export const adminLogs = pgTable('admin_logs', {
  id: varchar('id', { length: 26 }).primaryKey(),
  adminId: varchar('admin_id', { length: 26 }).notNull().references(() => users.id),
  
  // Action info
  action: adminActionEnum('action').notNull(),
  targetType: varchar('target_type', { length: 50 }).notNull(), // 'user', 'video_task', 'system'
  targetId: varchar('target_id', { length: 26 }),
  
  // Details
  description: text('description'),
  previousValue: jsonb('previous_value').$type<Record<string, unknown>>(),
  newValue: jsonb('new_value').$type<Record<string, unknown>>(),
  
  // Request info
  ipAddress: varchar('ip_address', { length: 45 }),
  userAgent: text('user_agent'),
  
  // Timestamps
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export type AdminLog = typeof adminLogs.$inferSelect;
export type NewAdminLog = typeof adminLogs.$inferInsert;
