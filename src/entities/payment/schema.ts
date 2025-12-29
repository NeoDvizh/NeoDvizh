import { pgTable, uuid, varchar, integer, text, timestamp, jsonb } from 'drizzle-orm/pg-core';
import { users } from '../user/schema';

export const payments = pgTable('payments', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: varchar('user_id', { length: 26 }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  yookassaPaymentId: varchar('yookassa_payment_id', { length: 100 }).unique(),
  amount: integer('amount').notNull(),
  currency: varchar('currency', { length: 3 }).default('RUB'),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  description: text('description'),
  metadata: jsonb('metadata'),
  paymentType: varchar('payment_type', { length: 20 }).default('tokens'),
  subscriptionId: uuid('subscription_id'),
  promoCodeId: uuid('promo_code_id'),
  originalAmount: integer('original_amount'),
  discountAmount: integer('discount_amount').default(0),
  bonusTokens: integer('bonus_tokens').default(0),
  tokensToCredit: integer('tokens_to_credit'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  confirmedAt: timestamp('confirmed_at'),
});

export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
