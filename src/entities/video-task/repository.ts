import { eq, and, desc, sql, count, avg, gte, lte } from 'drizzle-orm';
import { db } from '../../shared/lib/database';
import { videoTasks, type VideoTask, type NewVideoTask } from './schema';
import { generateId } from '../../shared/lib/utils';
import { NotFoundError } from '../../shared/lib/errors';
import type { VideoStatus, KieAiModel, AspectRatio } from '../../shared/config/constants';

// Find video task by ID
export const findVideoTaskById = async (id: string): Promise<VideoTask | null> => {
  const result = await db.select().from(videoTasks).where(eq(videoTasks.id, id)).limit(1);
  return result[0] || null;
};

// Find video task by ID and user ID
export const findVideoTaskByIdAndUser = async (id: string, userId: string): Promise<VideoTask | null> => {
  const result = await db
    .select()
    .from(videoTasks)
    .where(and(eq(videoTasks.id, id), eq(videoTasks.userId, userId)))
    .limit(1);
  return result[0] || null;
};

// Find video task by KIE AI task ID
export const findVideoTaskByKieTaskId = async (kieTaskId: string): Promise<VideoTask | null> => {
  const result = await db
    .select()
    .from(videoTasks)
    .where(eq(videoTasks.kieTaskId, kieTaskId))
    .limit(1);
  return result[0] || null;
};

// Create video task
export const createVideoTask = async (data: {
  userId: string;
  prompt: string;
  model?: KieAiModel;
  aspectRatio?: AspectRatio;
  requestedDuration?: string;
  requestedQuality?: '720p' | '1080p';
  removeWatermark?: boolean;
  imageUrls?: string[];
  notifyOnComplete?: boolean;
  metadata?: Record<string, unknown>;
}): Promise<VideoTask> => {
  const id = generateId();

  const insertData = {
    id,
    userId: data.userId,
    prompt: data.prompt,
    model: data.model || 'veo3',
    aspectRatio: data.aspectRatio || '16:9',
    requestedDuration: data.requestedDuration || '5',
    requestedQuality: data.requestedQuality || '720p',
    removeWatermark: data.removeWatermark ?? true,
    imageUrls: data.imageUrls,
    notifyOnComplete: data.notifyOnComplete ?? true,
    status: 'queued' as const,
    metadata: data.metadata,
  };

  const [task] = await db
    .insert(videoTasks)
    .values(insertData as typeof videoTasks.$inferInsert)
    .returning();

  return task;
};

// Update video task with KIE AI task ID
export const updateVideoTaskKieId = async (id: string, kieTaskId: string): Promise<VideoTask> => {
  const [updated] = await db
    .update(videoTasks)
    .set({
      kieTaskId,
      status: 'processing',
      startedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(videoTasks.id, id))
    .returning();

  if (!updated) {
    throw new NotFoundError('Video task');
  }

  return updated;
};

// Update video task status
export const updateVideoTaskStatus = async (
  id: string,
  status: VideoStatus,
  data?: {
    progress?: number;
    errorMessage?: string;
    errorCode?: string;
  }
): Promise<VideoTask> => {
  const [updated] = await db
    .update(videoTasks)
    .set({
      status: status as "queued" | "processing" | "completed" | "failed" | "cancelled",
      progress: data?.progress,
      errorMessage: data?.errorMessage,
      errorCode: data?.errorCode,
      updatedAt: new Date(),
      ...(status === 'completed' || status === 'failed' ? { completedAt: new Date() } : {}),
    })
    .where(eq(videoTasks.id, id))
    .returning();

  if (!updated) {
    throw new NotFoundError('Video task');
  }

  return updated;
};

// Complete video task with result
export const completeVideoTask = async (
  id: string,
  result: {
    resultVideoUrl: string;
    resultThumbnailUrl?: string;
    storedVideoPath?: string;
    storedThumbnailPath?: string;
    duration?: number;
    width?: number;
    height?: number;
    fileSize?: number;
  }
): Promise<VideoTask> => {
  const [updated] = await db
    .update(videoTasks)
    .set({
      status: 'completed',
      progress: 100,
      resultVideoUrl: result.resultVideoUrl,
      resultThumbnailUrl: result.resultThumbnailUrl,
      storedVideoPath: result.storedVideoPath,
      storedThumbnailPath: result.storedThumbnailPath,
      resultDuration: result.duration,
      width: result.width,
      height: result.height,
      fileSize: result.fileSize,
      completedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(videoTasks.id, id))
    .returning();

  if (!updated) {
    throw new NotFoundError('Video task');
  }

  return updated;
};

// Mark video task as notified
export const markVideoTaskNotified = async (id: string): Promise<void> => {
  await db
    .update(videoTasks)
    .set({
      notifiedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(videoTasks.id, id));
};

// Cancel video task
export const cancelVideoTask = async (id: string): Promise<VideoTask> => {
  const [updated] = await db
    .update(videoTasks)
    .set({
      status: 'cancelled',
      completedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(videoTasks.id, id))
    .returning();

  if (!updated) {
    throw new NotFoundError('Video task');
  }

  return updated;
};

// Increment retry count
export const incrementRetryCount = async (id: string): Promise<number> => {
  const task = await findVideoTaskById(id);
  if (!task) {
    throw new NotFoundError('Video task');
  }

  const newCount = (task.retryCount || 0) + 1;

  await db
    .update(videoTasks)
    .set({
      retryCount: newCount,
      status: 'queued',
      updatedAt: new Date(),
    })
    .where(eq(videoTasks.id, id));

  return newCount;
};

// Delete video task
export const deleteVideoTask = async (id: string): Promise<void> => {
  await db.delete(videoTasks).where(eq(videoTasks.id, id));
};

// Generic update video task
export const updateVideoTask = async (
  id: string,
  data: Partial<{
    status: VideoStatus;
    kieTaskId: string;
    progress: number;
    errorMessage: string;
    errorCode: string;
    resultVideoUrl: string;
    resultThumbnailUrl: string;
    storedVideoPath: string;
    storedThumbnailPath: string;
    resultDuration: number;
    width: number;
    height: number;
    fileSize: number;
    startedAt: Date;
    completedAt: Date;
    notifiedAt: Date;
  }>
): Promise<VideoTask> => {
  const updateData: Record<string, unknown> = {
    ...data,
    updatedAt: new Date(),
  };

  // Type cast status if provided
  if (data.status) {
    updateData.status = data.status as "queued" | "processing" | "completed" | "failed" | "cancelled";
  }

  const [updated] = await db
    .update(videoTasks)
    .set(updateData as typeof videoTasks.$inferInsert)
    .where(eq(videoTasks.id, id))
    .returning();

  if (!updated) {
    throw new NotFoundError('Video task');
  }

  return updated;
};

// Get user video tasks with pagination
export const getUserVideoTasks = async (params: {
  userId: string;
  page: number;
  limit: number;
  status?: VideoStatus;
}) => {
  const { userId, page, limit, status } = params;
  const offset = (page - 1) * limit;

  let whereClause = eq(videoTasks.userId, userId);
  if (status) {
    whereClause = and(whereClause, eq(videoTasks.status, status as "queued" | "processing" | "completed" | "failed" | "cancelled"))!;
  }

  const items = await db
    .select()
    .from(videoTasks)
    .where(whereClause)
    .orderBy(desc(videoTasks.createdAt))
    .limit(limit)
    .offset(offset);

  const countResult = await db
    .select({ count: count() })
    .from(videoTasks)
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

// Get all video tasks (admin) with pagination
export const getAllVideoTasks = async (params: {
  page: number;
  limit: number;
  status?: VideoStatus;
  userId?: string;
}) => {
  const { page, limit, status, userId } = params;
  const offset = (page - 1) * limit;

  let whereClause: ReturnType<typeof eq> | undefined;
  
  if (status && userId) {
    whereClause = and(
      eq(videoTasks.status, status as "queued" | "processing" | "completed" | "failed" | "cancelled"),
      eq(videoTasks.userId, userId)
    );
  } else if (status) {
    whereClause = eq(videoTasks.status, status as "queued" | "processing" | "completed" | "failed" | "cancelled");
  } else if (userId) {
    whereClause = eq(videoTasks.userId, userId);
  }

  const query = whereClause 
    ? db.select().from(videoTasks).where(whereClause)
    : db.select().from(videoTasks);

  const items = await query.orderBy(desc(videoTasks.createdAt)).limit(limit).offset(offset);

  const countQuery = whereClause
    ? db.select({ count: count() }).from(videoTasks).where(whereClause)
    : db.select({ count: count() }).from(videoTasks);
  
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

// Get video analytics
export const getVideoAnalytics = async (startDate?: Date, endDate?: Date) => {
  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const start = startDate || defaultStart;
  const end = endDate || now;

  const [stats] = await db
    .select({
      totalGenerations: count(),
      completedGenerations: sql<number>`count(*) filter (where ${videoTasks.status} = 'completed')`,
      failedGenerations: sql<number>`count(*) filter (where ${videoTasks.status} = 'failed')`,
      avgProcessingTime: sql<number>`avg(extract(epoch from (${videoTasks.completedAt} - ${videoTasks.startedAt}))) filter (where ${videoTasks.status} = 'completed')`,
    })
    .from(videoTasks)
    .where(and(gte(videoTasks.createdAt, start), lte(videoTasks.createdAt, end)));

  const modelBreakdown = await db
    .select({
      model: videoTasks.model,
      count: count(),
    })
    .from(videoTasks)
    .where(and(gte(videoTasks.createdAt, start), lte(videoTasks.createdAt, end)))
    .groupBy(videoTasks.model);

  return {
    totalGenerations: stats.totalGenerations,
    completedGenerations: stats.completedGenerations,
    failedGenerations: stats.failedGenerations,
    averageProcessingTime: Math.round(stats.avgProcessingTime || 0),
    modelBreakdown: Object.fromEntries(
      modelBreakdown.map((m) => [m.model, m.count])
    ),
  };
};

// Get queue stats
export const getQueueStats = async () => {
  const [stats] = await db
    .select({
      queued: sql<number>`count(*) filter (where ${videoTasks.status} = 'queued')`,
      processing: sql<number>`count(*) filter (where ${videoTasks.status} = 'processing')`,
    })
    .from(videoTasks);

  return {
    queueDepth: stats.queued,
    activeJobs: stats.processing,
  };
};

// Find recently failed tasks with KIE task ID (for re-evaluation on worker startup)
export const findRecentlyFailedTasksWithKieId = async (hoursAgo: number = 24): Promise<VideoTask[]> => {
  const cutoffTime = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
  
  const tasks = await db
    .select()
    .from(videoTasks)
    .where(
      and(
        eq(videoTasks.status, 'failed'),
        sql`${videoTasks.kieTaskId} IS NOT NULL`,
        gte(videoTasks.createdAt, cutoffTime)
      )
    )
    .orderBy(desc(videoTasks.createdAt));
  
  return tasks;
};

// Find stuck processing tasks (for recovery on worker startup)
export const findStuckProcessingTasks = async (hoursAgo: number = 2): Promise<VideoTask[]> => {
  const cutoffTime = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
  
  const tasks = await db
    .select()
    .from(videoTasks)
    .where(
      and(
        eq(videoTasks.status, 'processing'),
        sql`${videoTasks.kieTaskId} IS NOT NULL`,
        lte(videoTasks.updatedAt, cutoffTime)
      )
    )
    .orderBy(desc(videoTasks.createdAt));
  
  return tasks;
};

// Find completed tasks with temporary video URLs (not stored in Minio yet)
export const findTasksWithTemporaryUrls = async (): Promise<VideoTask[]> => {
  const tasks = await db
    .select()
    .from(videoTasks)
    .where(
      and(
        eq(videoTasks.status, 'completed'),
        sql`${videoTasks.resultVideoUrl} IS NOT NULL`,
        sql`${videoTasks.storedVideoPath} IS NULL`,
        // Only get tasks with temporary URLs (tempfile.aiquickdraw.com)
        sql`${videoTasks.resultVideoUrl} LIKE '%tempfile.aiquickdraw.com%'`
      )
    )
    .orderBy(desc(videoTasks.createdAt))
    .limit(50); // Process in batches
  
  return tasks;
};
