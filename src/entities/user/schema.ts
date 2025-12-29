import { pgTable, text, timestamp, boolean, varchar, pgEnum, uuid, integer } from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['user', 'admin', 'superadmin']);
export const userPlanEnum = pgEnum('user_plan', ['free', 'pro', 'enterprise']);

export const users = pgTable('users', {
  id: varchar('id', { length: 26 }).primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: varchar('name', { length: 255 }),
  role: userRoleEnum('role').notNull().default('user'),
  plan: userPlanEnum('plan').notNull().default('free'),

  phone: varchar('phone', { length: 20 }),
  phoneVerified: boolean('phone_verified').default(false),
  telegramId: varchar('telegram_id', { length: 50 }),
  vkId: varchar('vk_id', { length: 50 }),
  okId: varchar('ok_id', { length: 50 }),
  mailruId: varchar('mailru_id', { length: 50 }),

  emailVerified: boolean('email_verified').notNull().default(false),
  emailVerificationToken: varchar('email_verification_token', { length: 64 }),
  emailVerificationExpires: timestamp('email_verification_expires'),

  passwordResetToken: varchar('password_reset_token', { length: 64 }),
  passwordResetExpires: timestamp('password_reset_expires'),

  avatarUrl: text('avatar_url'),
  timezone: varchar('timezone', { length: 50 }).default('UTC'),
  emailNotifications: boolean('email_notifications').notNull().default(true),

  balance: integer('balance').default(0),
  tariffId: uuid('tariff_id'),
  tariffExpiresAt: timestamp('tariff_expires_at'),
  credits: varchar('credits', { length: 20 }).notNull().default('10'),

  isActive: boolean('is_active').notNull().default(true),
  disabledAt: timestamp('disabled_at'),
  disabledReason: text('disabled_reason'),

  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  lastLoginAt: timestamp('last_login_at'),
});

export const tariffs = pgTable('tariffs', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 50 }).notNull(),
  priceMonth: integer('price_month').notNull(),
  priceYear: integer('price_year').notNull(),
  tokensMonth: integer('tokens_month').notNull(),
  tokensYear: integer('tokens_year').notNull(),
  tokenPrice: text('token_price').notNull(),
  tokensYearMonthly: integer('tokens_year_monthly'),
  slug: varchar('slug', { length: 50 }),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const verificationCodes = pgTable('verification_codes', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: varchar('user_id', { length: 255 }),
  phone: varchar('phone', { length: 20 }),
  code: varchar('code', { length: 6 }).notNull(),
  type: varchar('type', { length: 20 }).notNull(),
  attempts: integer('attempts').default(0),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const loginHistory = pgTable('login_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: varchar('user_id', { length: 255 }),
  ipAddress: varchar('ip_address', { length: 45 }),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at').defaultNow(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Tariff = typeof tariffs.$inferSelect;
