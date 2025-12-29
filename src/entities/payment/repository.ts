import { eq } from 'drizzle-orm';
import { db } from '../../shared/lib/database';
import { payments, type Payment, type NewPayment } from './schema';

export const createPayment = async (data: NewPayment): Promise<Payment> => {
  const [payment] = await db.insert(payments).values(data).returning();
  return payment;
};

export const findPaymentById = async (id: string): Promise<Payment | null> => {
  const [payment] = await db.select().from(payments).where(eq(payments.id, id));
  return payment || null;
};

export const findPaymentByYookassaId = async (yookassaPaymentId: string): Promise<Payment | null> => {
  const [payment] = await db.select().from(payments).where(eq(payments.yookassaPaymentId, yookassaPaymentId));
  return payment || null;
};

export const updatePaymentStatus = async (id: string, status: string, yookassaPaymentId?: string): Promise<Payment | null> => {
  const updateData: Partial<Payment> = {
    status,
    updatedAt: new Date(),
  };
  if (yookassaPaymentId) {
    updateData.yookassaPaymentId = yookassaPaymentId;
  }
  if (status === 'succeeded') {
    updateData.confirmedAt = new Date();
  }
  const [updated] = await db.update(payments).set(updateData).where(eq(payments.id, id)).returning();
  return updated || null;
};

export const getUserPayments = async (userId: string): Promise<Payment[]> => {
  return db.select().from(payments).where(eq(payments.userId, userId));
};
