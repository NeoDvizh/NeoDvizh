import { eq, desc, sql, and, gte, lte } from 'drizzle-orm';
import { db } from '../../shared/lib/database';
import { adminLogs, type AdminLog, type NewAdminLog } from './schema';
import { generateId } from '../../shared/lib/utils';

type AdminAction = 
  | 'user_disabled'
  | 'user_enabled'
  | 'user_credits_modified'
  | 'user_role_changed'
  | 'video_task_retry'
  | 'video_task_force_complete'
  | 'system_setting_changed';

// Create admin log entry
export const createAdminLog = async (data: {
  adminId: string;
  action: AdminAction;
  targetType: 'user' | 'video_task' | 'system';
  targetId?: string;
  description?: string;
  previousValue?: Record<string, unknown>;
  newValue?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}): Promise<AdminLog> => {
  const id = generateId();

  const [log] = await db
    .insert(adminLogs)
    .values({
      id,
      adminId: data.adminId,
      action: data.action,
      targetType: data.targetType,
      targetId: data.targetId,
      description: data.description,
      previousValue: data.previousValue,
      newValue: data.newValue,
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
    })
    .returning();

  return log;
};

// Get admin logs with pagination
export const getAdminLogs = async (params: {
  page: number;
  limit: number;
  adminId?: string;
  action?: AdminAction;
  startDate?: Date;
  endDate?: Date;
}) => {
  const { page, limit, adminId, action, startDate, endDate } = params;
  const offset = (page - 1) * limit;

  let whereClause: ReturnType<typeof eq> | undefined;
  
  const conditions = [];
  if (adminId) {
    conditions.push(eq(adminLogs.adminId, adminId));
  }
  if (action) {
    conditions.push(eq(adminLogs.action, action));
  }
  if (startDate) {
    conditions.push(gte(adminLogs.createdAt, startDate));
  }
  if (endDate) {
    conditions.push(lte(adminLogs.createdAt, endDate));
  }

  const query = conditions.length > 0
    ? db.select().from(adminLogs).where(and(...conditions))
    : db.select().from(adminLogs);

  const items = await query.orderBy(desc(adminLogs.createdAt)).limit(limit).offset(offset);

  const countQuery = conditions.length > 0
    ? db.select({ count: sql<number>`count(*)` }).from(adminLogs).where(and(...conditions))
    : db.select({ count: sql<number>`count(*)` }).from(adminLogs);
  
  const countResult = await countQuery;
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
