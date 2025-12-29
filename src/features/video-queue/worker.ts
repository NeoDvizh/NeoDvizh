import { createVideoGenerationWorker, createNotificationWorker, createVideoStorageWorker, queueVideoStorage } from './queue';
import { queueLogger } from '../../shared/lib/logger';
import { connectRedis, closeRedisConnection } from '../../shared/lib/redis';
import { 
  findRecentlyFailedTasksWithKieId, 
  findStuckProcessingTasks,
  findTasksWithTemporaryUrls,
  completeVideoTask,
  updateVideoTaskStatus 
} from '../../entities/video-task/repository';
import { getSoraTaskStatus } from '../kie-ai/sora';
import { getTaskStatus } from '../kie-ai/veo';
import { getRunwayTaskStatus } from '../kie-ai/runway';

/**
 * Migrate videos with temporary URLs to Minio storage
 * This handles cases where video generation completed but storage job failed or wasn't queued
 */
const migrateTemporaryUrlsToMinio = async () => {
  queueLogger.info('Checking for videos with temporary URLs to migrate to Minio...');
  
  try {
    const tasksWithTempUrls = await findTasksWithTemporaryUrls();
    
    if (tasksWithTempUrls.length === 0) {
      queueLogger.info('No videos with temporary URLs found');
      return;
    }
    
    queueLogger.info({ count: tasksWithTempUrls.length }, 'Found videos with temporary URLs to migrate');
    
    for (const task of tasksWithTempUrls) {
      try {
        if (!task.resultVideoUrl) continue;
        
        queueLogger.info({
          taskId: task.id,
          videoUrl: task.resultVideoUrl.slice(0, 60) + '...',
        }, 'Queueing video for Minio storage');
        
        // Queue the video for download and storage
        await queueVideoStorage(task.id, task.userId, task.resultVideoUrl);
        
      } catch (err) {
        queueLogger.warn({
          taskId: task.id,
          error: (err as Error).message,
        }, 'Failed to queue video for Minio storage');
      }
    }
    
    queueLogger.info('Finished queueing videos for Minio migration');
  } catch (err) {
    queueLogger.error({ error: (err as Error).message }, 'Error during Minio migration check');
  }
};

/**
 * Re-evaluate recently failed tasks on worker startup
 * Checks if tasks marked as failed actually completed on KIE AI's side
 */
const reevaluateFailedTasks = async () => {
  queueLogger.info('Checking for recently failed tasks to re-evaluate...');
  
  try {
    // Get tasks that failed in the last 48 hours and have a KIE task ID
    const failedTasks = await findRecentlyFailedTasksWithKieId(48);
    
    if (failedTasks.length === 0) {
      queueLogger.info('No recently failed tasks to re-evaluate');
      return;
    }
    
    queueLogger.info({ count: failedTasks.length }, 'Found failed tasks to re-evaluate');
    
    for (const task of failedTasks) {
      try {
        queueLogger.info({
          taskId: task.id,
          kieTaskId: task.kieTaskId,
          model: task.model,
        }, 'Re-evaluating failed task');
        
        let status: 'generating' | 'completed' | 'failed';
        let videoUrl: string | undefined;
        
        // Check status based on model type
        const isSora = task.model.includes('sora');
        const isRunway = task.model === 'runway';
        
        if (isSora && task.kieTaskId) {
          const result = await getSoraTaskStatus(task.kieTaskId);
          status = result.status;
          videoUrl = result.videoUrl;
        } else if (isRunway && task.kieTaskId) {
          const result = await getRunwayTaskStatus(task.kieTaskId);
          status = result.status;
          videoUrl = result.videoUrl;
        } else if (task.kieTaskId) {
          const result = await getTaskStatus(task.kieTaskId, task.model as any);
          status = result.status;
          videoUrl = result.videoUrls?.[0];
        } else {
          continue;
        }
        
        if (status === 'completed' && videoUrl) {
          queueLogger.info({
            taskId: task.id,
            kieTaskId: task.kieTaskId,
            videoUrl,
          }, 'Task actually completed! Updating status...');
          
          await completeVideoTask(task.id, {
            resultVideoUrl: videoUrl,
          });
          
          // Queue video for download and storage to S3/Minio
          await queueVideoStorage(task.id, task.userId, videoUrl);
          
          queueLogger.info({ taskId: task.id }, 'Successfully recovered failed task');
        } else if (status === 'completed' && !videoUrl) {
          queueLogger.warn({
            taskId: task.id,
            kieTaskId: task.kieTaskId,
            status,
          }, 'Task completed but no video URL found - cannot recover');
        } else if (status === 'generating') {
          queueLogger.info({
            taskId: task.id,
            kieTaskId: task.kieTaskId,
          }, 'Task still generating on KIE AI - marking as processing');
          
          // Re-queue this task for polling
          await updateVideoTaskStatus(task.id, 'processing');
        } else {
          queueLogger.debug({
            taskId: task.id,
            status,
          }, 'Task confirmed as failed on KIE AI');
        }
      } catch (err) {
        queueLogger.warn({
          taskId: task.id,
          error: (err as Error).message,
        }, 'Failed to re-evaluate task');
      }
    }
    
    queueLogger.info('Finished re-evaluating failed tasks');
  } catch (err) {
    queueLogger.error({ error: (err as Error).message }, 'Error during task re-evaluation');
  }
};

/**
 * Check for stuck processing tasks and re-check their status
 */
const checkStuckTasks = async () => {
  queueLogger.info('Checking for stuck processing tasks...');
  
  try {
    const stuckTasks = await findStuckProcessingTasks(2); // Tasks stuck for 2+ hours
    
    if (stuckTasks.length === 0) {
      queueLogger.info('No stuck tasks found');
      return;
    }
    
    queueLogger.info({ count: stuckTasks.length }, 'Found stuck processing tasks');
    
    for (const task of stuckTasks) {
      try {
        queueLogger.info({
          taskId: task.id,
          kieTaskId: task.kieTaskId,
          model: task.model,
          stuckSince: task.updatedAt,
        }, 'Checking stuck task');
        
        // Similar logic to reevaluateFailedTasks but for stuck processing tasks
        const isSora = task.model.includes('sora');
        const isRunway = task.model === 'runway';
        
        let status: 'generating' | 'completed' | 'failed';
        let videoUrl: string | undefined;
        let error: string | undefined;
        
        if (isSora && task.kieTaskId) {
          const result = await getSoraTaskStatus(task.kieTaskId);
          status = result.status;
          videoUrl = result.videoUrl;
          error = result.error;
        } else if (isRunway && task.kieTaskId) {
          const result = await getRunwayTaskStatus(task.kieTaskId);
          status = result.status;
          videoUrl = result.videoUrl;
          error = result.error;
        } else if (task.kieTaskId) {
          const result = await getTaskStatus(task.kieTaskId, task.model as any);
          status = result.status;
          videoUrl = result.videoUrls?.[0];
          error = result.error;
        } else {
          continue;
        }
        
        if (status === 'completed' && videoUrl) {
          queueLogger.info({ taskId: task.id, videoUrl }, 'Stuck task completed! Updating...');
          await completeVideoTask(task.id, { resultVideoUrl: videoUrl });
        } else if (status === 'failed') {
          queueLogger.warn({ taskId: task.id, error }, 'Stuck task failed on KIE AI');
          await updateVideoTaskStatus(task.id, 'failed', {
            errorMessage: error || 'Task failed after being stuck',
            errorCode: 'STUCK_TASK_FAILED',
          });
        }
        // If still generating, leave it as processing
      } catch (err) {
        queueLogger.warn({
          taskId: task.id,
          error: (err as Error).message,
        }, 'Failed to check stuck task');
      }
    }
    
    queueLogger.info('Finished checking stuck tasks');
  } catch (err) {
    queueLogger.error({ error: (err as Error).message }, 'Error checking stuck tasks');
  }
};

const main = async () => {
  queueLogger.info('Starting video queue workers...');

  try {
    queueLogger.info('Connecting to Redis...');
    await connectRedis();
    queueLogger.info('Redis connected successfully');
  } catch (err) {
    const error = err as Error;
    queueLogger.error({ 
      err: error.message, 
      stack: error.stack,
      name: error.name 
    }, 'Failed to connect to Redis');
    throw err;
  }

  // Re-evaluate failed and stuck tasks on startup
  await reevaluateFailedTasks();
  await checkStuckTasks();
  
  // Migrate videos with temporary URLs to Minio
  await migrateTemporaryUrlsToMinio();

  const videoWorker = createVideoGenerationWorker();
  const notificationWorker = createNotificationWorker();
  const videoStorageWorker = createVideoStorageWorker();

  queueLogger.info('Workers started successfully');

  // Graceful shutdown
  const shutdown = async () => {
    queueLogger.info('Shutting down workers...');
    
    await videoWorker.close();
    await notificationWorker.close();
    await videoStorageWorker.close();
    await closeRedisConnection();
    
    queueLogger.info('Workers stopped');
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

main().catch((err) => {
  const error = err as Error;
  queueLogger.error({ 
    err: error.message, 
    stack: error.stack,
    name: error.name 
  }, 'Worker startup failed');
  process.exit(1);
});
