import { eq, and, lt } from 'drizzle-orm';
import { db } from '../../shared/lib/database';
import { subscriptions, type Subscription, type NewSubscription } from './schema';

export const createSubscription = async (data: NewSubscription): Promise<Subscription> => {
  const [subscription] = await db.insert(subscriptions).values(data).returning();
  return subscription;
};

export const findSubscriptionById = async (id: string): Promise<Subscription | null> => {
  const [subscription] = await db.select().from(subscriptions).where(eq(subscriptions.id, id));
  return subscription || null;
};

export const findActiveSubscriptionByUserId = async (userId: string): Promise<Subscription | null> => {
  const [subscription] = await db.select().from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), eq(subscriptions.status, 'active')));
  return subscription || null;
};

export const updateSubscription = async (id: string, data: Partial<Subscription>): Promise<Subscription | null> => {
  const [updated] = await db.update(subscriptions).set({ ...data, updatedAt: new Date() }).where(eq(subscriptions.id, id)).returning();
  return updated || null;
};

export const getSubscriptionsDueForTopup = async (date: Date): Promise<Subscription[]> => {
  return db.select().from(subscriptions)
    .where(and(eq(subscriptions.status, 'active'), lt(subscriptions.nextTokenCreditAt, date)));
};
