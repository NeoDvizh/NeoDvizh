import { pgTable, uuid, varchar, timestamp } from 'drizzle-orm/pg-core';
import { users, tariffs } from '../user/schema';

export const subscriptions = pgTable('subscriptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: varchar('user_id', { length: 26 }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  tariffId: uuid('tariff_id').notNull().references(() => tariffs.id),
  billingPeriod: varchar('billing_period', { length: 10 }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  startedAt: timestamp('started_at').notNull().defaultNow(),
  expiresAt: timestamp('expires_at').notNull(),
  nextTokenCreditAt: timestamp('next_token_credit_at'),
  paymentId: uuid('payment_id'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export type Subscription = typeof subscriptions.$inferSelect;
export type NewSubscription = typeof subscriptions.$inferInsert;
