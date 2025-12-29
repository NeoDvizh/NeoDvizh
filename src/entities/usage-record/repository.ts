import { eq, and, gte, lte, desc, sql, sum } from 'drizzle-orm';
import { db } from '../../shared/lib/database';
import { usageRecords, type UsageRecord, type NewUsageRecord } from './schema';
import { generateId } from '../../shared/lib/utils';

// Create usage record
export const createUsageRecord = async (data: {
  userId: string;
  videoTaskId?: string;
  action: string;
  creditsUsed?: number;
  metadata?: Record<string, unknown>;
}): Promise<UsageRecord> => {
  const id = generateId();

  const [record] = await db
    .insert(usageRecords)
    .values({
      id,
      userId: data.userId,
      videoTaskId: data.videoTaskId,
      action: data.action,
      creditsUsed: data.creditsUsed || 1,
      metadata: data.metadata ? JSON.stringify(data.metadata) : null,
    })
    .returning();

  return record;
};

// Get user usage records with pagination
export const getUserUsageRecords = async (params: {
  userId: string;
  page: number;
  limit: number;
  startDate?: Date;
  endDate?: Date;
}) => {
  const { userId, page, limit, startDate, endDate } = params;
  const offset = (page - 1) * limit;

  let whereClause = eq(usageRecords.userId, userId);
  
  if (startDate && endDate) {
    whereClause = and(
      whereClause,
      gte(usageRecords.createdAt, startDate),
      lte(usageRecords.createdAt, endDate)
    )!;
  }

  const items = await db
    .select()
    .from(usageRecords)
    .where(whereClause)
    .orderBy(desc(usageRecords.createdAt))
    .limit(limit)
    .offset(offset);

  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(usageRecords)
    .where(whereClause);
  const total = countResult[0]?.count || 0;

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

// Get user monthly usage
export const getUserMonthlyUsage = async (userId: string, year?: number, month?: number) => {
  const now = new Date();
  const targetYear = year || now.getFullYear();
  const targetMonth = month || now.getMonth();
  
  const startDate = new Date(targetYear, targetMonth, 1);
  const endDate = new Date(targetYear, targetMonth + 1, 0, 23, 59, 59);

  const [result] = await db
    .select({
      totalCredits: sum(usageRecords.creditsUsed),
      count: sql<number>`count(*)`,
    })
    .from(usageRecords)
    .where(
      and(
        eq(usageRecords.userId, userId),
        gte(usageRecords.createdAt, startDate),
        lte(usageRecords.createdAt, endDate)
      )
    );

  return {
    totalCreditsUsed: Number(result.totalCredits) || 0,
    totalActions: result.count || 0,
    period: {
      year: targetYear,
      month: targetMonth + 1,
    },
  };
};

// Get usage by action type
export const getUserUsageByAction = async (
  userId: string,
  startDate: Date,
  endDate: Date
) => {
  const results = await db
    .select({
      action: usageRecords.action,
      count: sql<number>`count(*)`,
      totalCredits: sum(usageRecords.creditsUsed),
    })
    .from(usageRecords)
    .where(
      and(
        eq(usageRecords.userId, userId),
        gte(usageRecords.createdAt, startDate),
        lte(usageRecords.createdAt, endDate)
      )
    )
    .groupBy(usageRecords.action);

  return results.map((r) => ({
    action: r.action,
    count: r.count,
    totalCredits: Number(r.totalCredits) || 0,
  }));
};
