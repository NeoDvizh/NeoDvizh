import { eq, and, desc, count } from 'drizzle-orm';
import { db } from '../../shared/lib/database';
import { imageTasks, ImageTask, NewImageTask } from './schema';
import { generateId } from '../../shared/lib/utils';

export const createImageTask = async (data: Omit<NewImageTask, 'id'>): Promise<ImageTask> => {
  const id = generateId();
  const [task] = await db.insert(imageTasks).values({ id, ...data }).returning();
  return task;
};

export const findImageTaskById = async (id: string): Promise<ImageTask | undefined> => {
  const [task] = await db.select().from(imageTasks).where(eq(imageTasks.id, id)).limit(1);
  return task;
};

export const findImageTaskByIdAndUser = async (id: string, userId: string): Promise<ImageTask | undefined> => {
  const [task] = await db.select().from(imageTasks)
    .where(and(eq(imageTasks.id, id), eq(imageTasks.userId, userId))).limit(1);
  return task;
};

export const findImageTaskByKieTaskId = async (kieTaskId: string): Promise<ImageTask | undefined> => {
  const [task] = await db.select().from(imageTasks).where(eq(imageTasks.kieTaskId, kieTaskId)).limit(1);
  return task;
};

export const getUserImageTasks = async (options: {
  userId: string;
  page?: number;
  limit?: number;
  status?: ImageTask['status'];
  operation?: ImageTask['operation'];
}): Promise<{ items: ImageTask[]; meta: { page: number; limit: number; total: number; totalPages: number } }> => {
  const { userId, page = 1, limit = 20, status, operation } = options;
  const offset = (page - 1) * limit;
  const conditions = [eq(imageTasks.userId, userId)];
  if (status) conditions.push(eq(imageTasks.status, status));
  if (operation) conditions.push(eq(imageTasks.operation, operation));

  const [items, [{ total }]] = await Promise.all([
    db.select().from(imageTasks).where(and(...conditions)).orderBy(desc(imageTasks.createdAt)).limit(limit).offset(offset),
    db.select({ total: count() }).from(imageTasks).where(and(...conditions)),
  ]);

  return { items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

export const updateImageTask = async (id: string, data: Partial<Omit<ImageTask, 'id' | 'userId' | 'createdAt'>>): Promise<ImageTask> => {
  const [task] = await db.update(imageTasks).set({ ...data, updatedAt: new Date() }).where(eq(imageTasks.id, id)).returning();
  return task;
};

export const cancelImageTask = async (id: string): Promise<ImageTask> => updateImageTask(id, { status: 'cancelled' });

export const deleteImageTask = async (id: string): Promise<void> => {
  await db.delete(imageTasks).where(eq(imageTasks.id, id));
};

export const getProcessingTasks = async (limit = 50) => {
  return db
    .select()
    .from(imageTasks)
    .where(eq(imageTasks.status, 'processing'))
    .limit(limit);
};
