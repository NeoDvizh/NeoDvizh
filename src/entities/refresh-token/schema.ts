import { 
  pgTable, 
  text, 
  timestamp, 
  varchar
} from 'drizzle-orm/pg-core';
import { users } from '../user/schema';

// Refresh Tokens Table (for JWT refresh token tracking and revocation)
export const refreshTokens = pgTable('refresh_tokens', {
  id: varchar('id', { length: 26 }).primaryKey(),
  userId: varchar('user_id', { length: 26 }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  token: varchar('token', { length: 64 }).notNull().unique(),
  
  // Device info
  deviceInfo: text('device_info'),
  ipAddress: varchar('ip_address', { length: 45 }),
  
  // Validity
  expiresAt: timestamp('expires_at').notNull(),
  revokedAt: timestamp('revoked_at'),
  
  // Timestamps
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export type RefreshToken = typeof refreshTokens.$inferSelect;
export type NewRefreshToken = typeof refreshTokens.$inferInsert;
