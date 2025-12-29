import { kieAiLogger } from '../../shared/lib/logger';
import {
  findVideoTaskByKieTaskId,
  completeVideoTask,
  updateVideoTaskStatus,
} from '../../entities/video-task/repository';
import {
  uploadFile,
  generateVideoPath,
  generateThumbnailPath,
} from '../../shared/lib/s3';
import { queueNotification } from '../video-queue/queue';
import type { KieAiWebhookPayload } from '../../shared/types';

// Process KIE AI webhook (legacy - now using polling in queue worker)
export const processKieAiWebhook = async (
  payload: KieAiWebhookPayload,
  _rawBody: string,
  _signature?: string
): Promise<{ success: boolean; message: string }> => {
  const { taskId, status, result, error } = payload;
  kieAiLogger.info({ taskId, status }, 'Processing KIE AI webhook');

  // Find the video task
  const task = await findVideoTaskByKieTaskId(taskId);
  if (!task) {
    kieAiLogger.warn({ taskId }, 'Video task not found for KIE AI task');
    return { success: false, message: 'Task not found' };
  }

  // Skip if task is already completed or cancelled
  if (task.status === 'completed' || task.status === 'cancelled') {
    kieAiLogger.info({ taskId, status: task.status }, 'Task already finished');
    return { success: true, message: 'Task already processed' };
  }

  if (status === 'completed' && result) {
    try {
      // Download and store video to S3/R2
      let storedVideoPath: string | undefined;
      let storedThumbnailPath: string | undefined;

      if (result.video_url) {
        const videoResponse = await fetch(result.video_url);
        if (videoResponse.ok) {
          const videoBuffer = Buffer.from(await videoResponse.arrayBuffer());
          storedVideoPath = generateVideoPath(task.userId, task.id);
          await uploadFile(storedVideoPath, videoBuffer, 'video/mp4');
        }
      }

      if (result.thumbnail_url) {
        const thumbnailResponse = await fetch(result.thumbnail_url);
        if (thumbnailResponse.ok) {
          const thumbnailBuffer = Buffer.from(await thumbnailResponse.arrayBuffer());
          storedThumbnailPath = generateThumbnailPath(task.userId, task.id);
          await uploadFile(storedThumbnailPath, thumbnailBuffer, 'image/jpeg');
        }
      }

      // Update task as completed
      await completeVideoTask(task.id, {
        resultVideoUrl: result.video_url,
        resultThumbnailUrl: result.thumbnail_url,
        storedVideoPath,
        storedThumbnailPath,
        duration: result.duration,
        width: result.width,
        height: result.height,
      });

      // Queue notification
      if (task.notifyOnComplete) {
        await queueNotification(task.id, task.userId, 'completed');
      }

      kieAiLogger.info({ taskId: task.id }, 'Video task completed successfully');
      return { success: true, message: 'Task completed' };
    } catch (err) {
      kieAiLogger.error({ taskId: task.id, error: err }, 'Error processing completed task');
      
      await updateVideoTaskStatus(task.id, 'failed', {
        errorMessage: err instanceof Error ? err.message : 'Processing error',
        errorCode: 'PROCESSING_ERROR',
      });

      return { success: false, message: 'Processing error' };
    }
  } else if (status === 'failed' && error) {
    await updateVideoTaskStatus(task.id, 'failed', {
      errorMessage: error.message,
      errorCode: error.code,
    });

    // Queue failure notification
    await queueNotification(task.id, task.userId, 'failed');

    kieAiLogger.info({ taskId: task.id, error }, 'Video task failed');
    return { success: true, message: 'Task marked as failed' };
  } else if (status === 'processing') {
    // Update progress if provided
    await updateVideoTaskStatus(task.id, 'processing');
    return { success: true, message: 'Task processing' };
  }

  return { success: true, message: 'Webhook processed' };
};
