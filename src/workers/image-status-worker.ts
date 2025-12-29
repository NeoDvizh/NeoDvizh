import { getProcessingTasks, updateImageTask } from '../entities/image-task/repository';
import { getImageTaskStatus } from '../features/kie-ai/images';
import { createLogger } from '../shared/lib/logger';

const logger = createLogger('image-status-worker');
const POLL_INTERVAL = 30000;

export const startImageStatusWorker = () => {
  logger.info('Starting image status worker');
  
  setInterval(async () => {
    try {
      const tasks = await getProcessingTasks();
      if (tasks.length === 0) return;
      
      logger.debug({ count: tasks.length }, 'Checking processing tasks');
      
      for (const task of tasks) {
        if (!task.kieTaskId) continue;
        try {
          const status = await getImageTaskStatus(task.kieTaskId);
          if (status.status === 'completed') {
            await updateImageTask(task.id, { status: 'completed', resultImageUrls: status.imageUrls, completedAt: new Date() });
            logger.info({ taskId: task.id }, 'Task completed');
          } else if (status.status === 'failed') {
            await updateImageTask(task.id, { status: 'failed', errorMessage: status.error });
            logger.warn({ taskId: task.id, error: status.error }, 'Task failed');
          }
        } catch (err) {
          logger.error({ taskId: task.id, err }, 'Error checking task status');
        }
      }
    } catch (err) {
      logger.error({ err }, 'Worker error');
    }
  }, POLL_INTERVAL);
};
