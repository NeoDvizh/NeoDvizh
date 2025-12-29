import { eq, and, gt, lt, or, isNull, sql } from 'drizzle-orm';
import { db } from '../../shared/lib/database';
import { promoCodes, type PromoCode, type NewPromoCode } from './schema';

export const createPromoCode = async (data: NewPromoCode): Promise<PromoCode> => {
  const [promo] = await db.insert(promoCodes).values(data).returning();
  return promo;
};

export const findValidPromoCode = async (code: string, tariffId?: string): Promise<PromoCode | null> => {
  const now = new Date();
  const conditions = [
    eq(promoCodes.code, code.toUpperCase()),
    eq(promoCodes.isActive, true),
    or(isNull(promoCodes.validFrom), lt(promoCodes.validFrom, now)),
    or(isNull(promoCodes.validUntil), gt(promoCodes.validUntil, now)),
    or(isNull(promoCodes.maxUses), sql`${promoCodes.currentUses} < ${promoCodes.maxUses}`)
  ];
  
  // Если tariffId передан, проверяем что промокод либо для этого тарифа, либо универсальный
  if (tariffId) {
    conditions.push(or(isNull(promoCodes.tariffId), eq(promoCodes.tariffId, tariffId)));
  }
  
  const [promo] = await db.select().from(promoCodes).where(and(...conditions));
  return promo || null;
};

export const incrementPromoCodeUsage = async (id: string): Promise<void> => {
  await db.update(promoCodes).set({ currentUses: sql`${promoCodes.currentUses} + 1` }).where(eq(promoCodes.id, id));
};

// Admin functions
export const getAllPromoCodes = async (): Promise<PromoCode[]> => {
  return await db.select().from(promoCodes).orderBy(promoCodes.createdAt);
};

export const deletePromoCode = async (id: string): Promise<void> => {
  await db.delete(promoCodes).where(eq(promoCodes.id, id));
};

export const updatePromoCode = async (id: string, data: Partial<NewPromoCode>): Promise<PromoCode> => {
  const [updated] = await db.update(promoCodes).set(data).where(eq(promoCodes.id, id)).returning();
  return updated;
};
