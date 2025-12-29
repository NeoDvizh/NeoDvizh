import { Queue, Worker, Job } from 'bullmq';
import { redis } from '../../shared/lib/redis';
import { queueLogger } from '../../shared/lib/logger';
import { QUEUE_NAMES } from '../../shared/config/constants';
import { env } from '../../shared/config/env';
import {
  createTextToVideoTask,
  createImageToVideoTask,
  waitForTaskCompletion,
  createRunwayVideoTask,
  waitForRunwayTaskCompletion,
  createTransitionVideoTask,
  createMaterialVideoTask,
  createSoraTextToVideoTask,
  createSoraImageToVideoTask,
  createSoraStoryboardTask,
  waitForSoraTaskCompletion,
  createGrokTextToVideoTask,
  createGrokImageToVideoTask,
  waitForGrokTaskCompletion,
  createSeedanceTextToVideoTask,
  createSeedanceImageToVideoTask,
  waitForSeedanceTaskCompletion,
  createWanTextToVideoTask,
  createWanImageToVideoTask,
  waitForWanTaskCompletion,
  createKlingTextToVideoTask,
  createKlingImageToVideoTask,
  waitForKlingTaskCompletion,
  downloadVideo,
} from '../kie-ai/client';
import {
  findVideoTaskById,
  updateVideoTaskStatus,
  incrementRetryCount,
  updateVideoTaskKieId,
  completeVideoTask,
  markVideoTaskNotified,
  updateVideoTask,
} from '../../entities/video-task/repository';
import { createUsageRecord } from '../../entities/usage-record/repository';
import { findUserById } from '../../entities/user/repository';
import { getSignedDownloadUrl, uploadFile, generateVideoPath, getPublicUrl } from '../../shared/lib/s3';
import { sendVideoCompletedEmail } from '../../shared/lib/email';
// Queue configuration
const defaultJobOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential' as const,
    delay: 5000,
  },
  removeOnComplete: {
    age: 3600 * 24,
    count: 1000,
  },
  removeOnFail: {
    age: 3600 * 24 * 7,
  },
};
// Video Generation Queue
export const videoGenerationQueue = new Queue(QUEUE_NAMES.VIDEO_GENERATION, {
  connection: redis,
  defaultJobOptions,
});
// Notification Queue
export const notificationQueue = new Queue(QUEUE_NAMES.VIDEO_NOTIFICATION, {
  connection: redis,
  defaultJobOptions,
});
// Thumbnail Generation Queue
export const thumbnailQueue = new Queue(QUEUE_NAMES.THUMBNAIL_GENERATION, {
  connection: redis,
  defaultJobOptions,
});
// Video Storage Queue
export const videoStorageQueue = new Queue(QUEUE_NAMES.VIDEO_STORAGE || 'video-storage', {
  connection: redis,
  defaultJobOptions: {
    ...defaultJobOptions,
    attempts: 3,
  },
});

// Job Types
interface VideoGenerationJobData {
  videoTaskId: string;
  userId: string;
}

interface NotificationJobData {
  videoTaskId: string;
  userId: string;
  type: 'completed' | 'failed';
}

interface ThumbnailJobData {
  videoTaskId: string;
  videoUrl: string;
  userId: string;
}

interface VideoStorageJobData {
  videoTaskId: string;
  userId: string;
  videoUrl: string;
}

// Add job to video generation queue
export const queueVideoGeneration = async (
  videoTaskId: string,
  userId: string
): Promise<string> => {
  const job = await videoGenerationQueue.add(
    'generate',
    { videoTaskId, userId },
    {
      jobId: videoTaskId,
    }
  );

  queueLogger.info({ videoTaskId, jobId: job.id }, 'Video generation job queued');
  return job.id || videoTaskId;
};

// Add notification job
export const queueNotification = async (
  videoTaskId: string,
  userId: string,
  type: 'completed' | 'failed'
): Promise<void> => {
  await notificationQueue.add('notify', { videoTaskId, userId, type });
  queueLogger.debug({ videoTaskId, type }, 'Notification job queued');
};

// Add thumbnail generation job
export const queueThumbnailGeneration = async (
  videoTaskId: string,
  videoUrl: string,
  userId: string
): Promise<void> => {
  await thumbnailQueue.add('generate', { videoTaskId, videoUrl, userId });
  queueLogger.debug({ videoTaskId }, 'Thumbnail generation job queued');
};

// Add video storage job - downloads from KIE AI and stores to S3/Minio
export const queueVideoStorage = async (
  videoTaskId: string,
  userId: string,
  videoUrl: string
): Promise<void> => {
  await videoStorageQueue.add('store', { videoTaskId, userId, videoUrl }, {
    jobId: `storage-${videoTaskId}`,
  });
  queueLogger.debug({ videoTaskId }, 'Video storage job queued');
};

// Video Generation Worker
export const createVideoGenerationWorker = () => {
  const worker = new Worker<VideoGenerationJobData>(
    QUEUE_NAMES.VIDEO_GENERATION,
    async (job: Job<VideoGenerationJobData>) => {
      const { videoTaskId, userId } = job.data;
      const jobStartTime = Date.now();
      
      queueLogger.info({ 
        videoTaskId, 
        userId,
        attempt: job.attemptsMade + 1,
        maxAttempts: job.opts.attempts || 3,
        jobId: job.id,
      }, 'Processing video generation job');

      const task = await findVideoTaskById(videoTaskId);
      if (!task) {
        queueLogger.error({ videoTaskId }, 'Video task not found in database');
        throw new Error(`Video task ${videoTaskId} not found`);
      }

      queueLogger.info({
        videoTaskId,
        model: task.model,
        aspectRatio: task.aspectRatio,
        hasImages: !!(task.imageUrls && task.imageUrls.length > 0),
        imageCount: task.imageUrls?.length || 0,
        promptLength: task.prompt.length,
        promptPreview: task.prompt.slice(0, 80),
      }, 'Task details loaded');

      // Skip if already completed or cancelled
      if (task.status === 'completed' || task.status === 'cancelled') {
        queueLogger.info({ videoTaskId, status: task.status }, 'Task already finished, skipping');
        return;
      }

      // Determine generation type
      const isRunway = task.model === 'runway' || task.model?.startsWith('runway-gen3');
      const isSora2 = task.model === 'sora2' || task.model === 'sora2-pro';
      const isSoraStoryboard = task.model === 'sora-2-pro-storyboard';
      const isVeo31 = task.model === 'veo3_1' || task.model === 'veo3_1_fast' || task.model?.startsWith('veo3.1');
      const isGrok = task.model === 'grok';
      const isGrokI2V = task.model === 'grok-i2v';
      const isSeedance = task.model?.startsWith('seedance-v1');
      const isWan = task.model?.startsWith('wan2.6');
      const isKling = task.model?.startsWith('kling2.6');
      const metadata = task.metadata as any || {};
      const generationType = isRunway 
        ? 'runway' 
        : isSoraStoryboard
          ? 'sora-storyboard'
          : isSora2
            ? 'sora2'
            : isGrok
              ? 'grok-t2v'
              : isGrokI2V
                ? 'grok-i2v'
                : (task.imageUrls && task.imageUrls.length > 0)
                  ? (isVeo31 && task.imageUrls.length === 2 ? 'transition' : 'image-to-video')
                  : 'text-to-video';

      queueLogger.info({
        videoTaskId,
        generationType,
        model: task.model,
        isVeo31,
        isSora2,
        isSoraStoryboard,
        isGrok,
        isGrokI2V,
      }, `Starting ${generationType} generation`);

      // Call KIE AI API based on model type
      let kieResult: { taskId: string };
      const apiCallStartTime = Date.now();
      
      if (isRunway) {
        // Runway API
        kieResult = await createRunwayVideoTask({
          prompt: task.prompt,
          duration: (task.requestedDuration === '10' ? 10 : 5) as 5 | 10,
          quality: (task.requestedQuality || '720p') as '720p' | '1080p',
          aspectRatio: task.aspectRatio as '16:9' | '9:16' | '1:1' | '4:3' | '3:4',
          imageUrl: task.imageUrls?.[0],
        });
      } else if (isSoraStoryboard) {
        // Sora Storyboard
        // Storyboard: uses image_urls as keyframes, not shots
        // Duration and orientation come from metadata
        const duration = metadata.storyboardDuration || '15';
        const orientation = metadata.storyboardOrientation || 'landscape';

        if (!task.imageUrls || task.imageUrls.length === 0) {
          throw new Error('Storyboard requires at least one image');
        }

        kieResult = await createSoraStoryboardTask({
          imageUrls: task.imageUrls,
          duration: duration as '10' | '15' | '25',
          orientation: orientation as 'landscape' | 'portrait',
        });
      } else if (isSora2) {
        // Sora 2 API (uses different Jobs API)
        if (task.imageUrls && task.imageUrls.length > 0) {
          // Sora 2 image-to-video
          kieResult = await createSoraImageToVideoTask({
            imageUrl: task.imageUrls[0],
            prompt: task.prompt,
            aspectRatio: task.aspectRatio as '16:9' | '9:16' | '1:1',
            duration: task.requestedDuration as '5' | '8',
          });
        } else {
          // Sora 2 text-to-video
          kieResult = await createSoraTextToVideoTask({
            prompt: task.prompt,
            aspectRatio: task.aspectRatio as '16:9' | '9:16' | '1:1',
            duration: task.requestedDuration as '5' | '8',
          });
        }
      } else if (isGrok || isGrokI2V) {
        // Grok Imagine API
        const mode = metadata.grokMode || 'normal';
        
        if (isGrokI2V && task.imageUrls && task.imageUrls.length > 0) {
          // Grok image-to-video
          kieResult = await createGrokImageToVideoTask({
            imageUrl: task.imageUrls[0],
            prompt: task.prompt,
            mode: mode as 'fun' | 'normal' | 'spicy',
          });
        } else {
          // Grok text-to-video
          kieResult = await createGrokTextToVideoTask({
            prompt: task.prompt,
            aspectRatio: task.aspectRatio as '16:9' | '9:16' | '1:1',
            mode: mode as 'fun' | 'normal' | 'spicy',
          });
        }
      } else if (isSeedance) {
        // Seedance API
        const variant = metadata.mode?.toLowerCase() || (task.model?.includes("pro") ? "pro" : task.model?.includes("fast") ? "fast" : "lite");
        const resolution = metadata.resolution || (task.model?.includes("1080p") ? "1080p" : task.model?.includes("480p") ? "480p" : "720p");
        const duration = metadata.duration || (task.model?.includes("10s") ? "10" : "5");
        if (task.imageUrls && task.imageUrls.length > 0) {
          kieResult = await createSeedanceImageToVideoTask({
            prompt: task.prompt,
            imageUrl: task.imageUrls[0],
            variant: variant as 'lite' | 'fast' | 'pro',
            resolution: resolution as '480p' | '720p' | '1080p',
            duration: duration as '5' | '10',
          });
        } else {
          kieResult = await createSeedanceTextToVideoTask({
            prompt: task.prompt,
            variant: variant as 'lite' | 'fast' | 'pro',
            resolution: resolution as '480p' | '720p' | '1080p',
            duration: duration as '5' | '10',
          });
        }
      } else if (isWan) {
        // Wan 2.6 API
        const resolution = metadata.resolution || (task.model?.includes("1080p") ? "1080p" : "720p");
        const duration = metadata.duration || (task.model?.includes("15s") ? "15" : task.model?.includes("10s") ? "10" : "5");
        if (task.imageUrls && task.imageUrls.length > 0) {
          kieResult = await createWanImageToVideoTask({
            prompt: task.prompt,
            imageUrl: task.imageUrls[0],
            resolution: resolution as '720p' | '1080p',
            duration: duration as '5' | '10' | '15',
          });
        } else {
          kieResult = await createWanTextToVideoTask({
            prompt: task.prompt,
            resolution: resolution as '720p' | '1080p',
            duration: duration as '5' | '10' | '15',
          });
        }
      } else if (isKling) {
        // Kling 2.6 API
        const enableAudio = metadata.mode?.includes("audio") || task.model?.includes("audio");
        if (task.imageUrls && task.imageUrls.length > 0) {
          kieResult = await createKlingImageToVideoTask({
            prompt: task.prompt,
            imageUrl: task.imageUrls[0],
            duration: duration as '5' | '10',
            enableAudio,
            aspectRatio: task.aspectRatio as '16:9' | '9:16' | '1:1',
          });
        } else {
          kieResult = await createKlingTextToVideoTask({
            prompt: task.prompt,
            duration: duration as '5' | '10',
            enableAudio,
            aspectRatio: task.aspectRatio as '16:9' | '9:16' | '1:1',
          });
        }
      } else if (task.imageUrls && task.imageUrls.length > 0) {
        // Image-to-video generation
        if (isVeo31 && task.imageUrls.length === 2) {
          // Veo 3.1: First and last frames to video (transition)
          kieResult = await createTransitionVideoTask({
            watermark: metadata.watermark,
            enableTranslation: metadata.enableTranslation,
            prompt: task.prompt,
            firstFrameUrl: task.imageUrls[0],
            lastFrameUrl: task.imageUrls[1],
            model: task.model as 'veo3_1' | 'veo3_1_fast',
            aspectRatio: task.aspectRatio as '16:9' | '9:16' | 'auto',
          });
        } else {
          // Standard image-to-video (Veo/Sora)
          kieResult = await createImageToVideoTask({
            watermark: metadata.watermark,
            seeds: metadata.seeds,
            enableTranslation: metadata.enableTranslation,
            prompt: task.prompt,
            imageUrls: task.imageUrls,
            model: task.model as 'veo2' | 'veo3' | 'veo3_fast' | 'veo3_1' | 'veo3_1_fast' | 'sora2' | 'sora2-pro',
            aspectRatio: task.aspectRatio as '16:9' | '9:16' | '1:1' | 'auto',
          });
        }
      } else {
        // Text-to-video generation (Veo/Sora)
        kieResult = await createTextToVideoTask({
          watermark: metadata.watermark,
          seeds: metadata.seeds,
          enableTranslation: metadata.enableTranslation,
          prompt: task.prompt,
          model: task.model as 'veo2' | 'veo3' | 'veo3_fast' | 'veo3_1' | 'veo3_1_fast' | 'sora2' | 'sora2-pro',
          aspectRatio: task.aspectRatio as '16:9' | '9:16' | '1:1' | 'auto',
        });
      }

      const apiCallTime = Date.now() - apiCallStartTime;
      queueLogger.info({
        videoTaskId,
        kieTaskId: kieResult.taskId,
        apiCallTimeMs: apiCallTime,
        model: task.model,
      }, 'KIE AI task created, updating database');

      // Update task with KIE AI task ID
      await updateVideoTaskKieId(videoTaskId, kieResult.taskId);
      await updateVideoTaskStatus(videoTaskId, 'processing');

      queueLogger.info({
        videoTaskId,
        kieTaskId: kieResult.taskId,
      }, 'Starting to poll for completion');

      // Poll for completion based on model type
      const pollingStartTime = Date.now();
      
      if (isRunway) {
        const result = await waitForRunwayTaskCompletion(kieResult.taskId, {
          pollingInterval: 30000,
          timeout: 600000,
        });

        const pollingTime = Date.now() - pollingStartTime;
        
        if (result.status === 'completed' && result.videoUrl) {
          queueLogger.info({
            videoTaskId,
            kieTaskId: kieResult.taskId,
            pollingTimeMs: pollingTime,
            pollingTimeSec: Math.round(pollingTime / 1000),
            videoUrl: result.videoUrl,
          }, 'Runway generation completed successfully');
          
          await completeVideoTask(videoTaskId, {
            resultVideoUrl: result.videoUrl,
            resultThumbnailUrl: result.thumbnailUrl,
          });
          // Queue video for download and storage to S3/Minio
          await queueVideoStorage(videoTaskId, userId, result.videoUrl);
          await queueNotification(videoTaskId, userId, 'completed');
        } else if (result.status === 'failed' || result.status === 'timeout') {
          queueLogger.warn({
            videoTaskId,
            kieTaskId: kieResult.taskId,
            status: result.status,
            error: result.error,
            pollingTimeMs: pollingTime,
          }, 'Runway generation failed');
          
          await updateVideoTaskStatus(videoTaskId, 'failed', {
            errorMessage: result.error || 'Generation failed or timed out',
            errorCode: result.status === 'timeout' ? 'TIMEOUT' : 'GENERATION_FAILED',
          });
          await queueNotification(videoTaskId, userId, 'failed');
        }
      } else if (isSora2 || isSoraStoryboard) {
        // Sora 2 uses separate Jobs API polling
        const result = await waitForSoraTaskCompletion(kieResult.taskId, {
          pollingInterval: 30000,
          timeout: 900000, // Sora may take longer - 15 minutes
        });

        const pollingTime = Date.now() - pollingStartTime;

        if (result.status === 'completed' && result.videoUrl) {
          queueLogger.info({
            videoTaskId,
            kieTaskId: kieResult.taskId,
            pollingTimeMs: pollingTime,
            pollingTimeSec: Math.round(pollingTime / 1000),
            videoUrl: result.videoUrl,
            model: task.model,
          }, 'Sora generation completed successfully');
          await completeVideoTask(videoTaskId, {
            resultVideoUrl: result.videoUrl,
          });
          // Queue video for download and storage to S3/Minio
          await queueVideoStorage(videoTaskId, userId, result.videoUrl);
          await queueNotification(videoTaskId, userId, 'completed');
        } else if (result.status === 'failed' || result.status === 'timeout') {
          queueLogger.warn({
            videoTaskId,
            kieTaskId: kieResult.taskId,
            status: result.status,
            error: result.error,
            pollingTimeMs: pollingTime,
            model: task.model,
          }, 'Sora generation failed');
          
          await updateVideoTaskStatus(videoTaskId, 'failed', {
            errorMessage: result.error || 'Sora generation failed or timed out',
            errorCode: result.status === 'timeout' ? 'TIMEOUT' : 'GENERATION_FAILED',
          });
          await queueNotification(videoTaskId, userId, 'failed');
        }
      } else if (isGrok || isGrokI2V) {
        // Grok uses Jobs API polling (same as Sora)
        const result = await waitForGrokTaskCompletion(kieResult.taskId, {
          pollingInterval: 30000,
          timeout: 600000, // 10 minutes
        });

        const pollingTime = Date.now() - pollingStartTime;

        if (result.status === 'completed' && result.videoUrl) {
          queueLogger.info({
            videoTaskId,
            kieTaskId: kieResult.taskId,
            pollingTimeMs: pollingTime,
            pollingTimeSec: Math.round(pollingTime / 1000),
            videoUrl: result.videoUrl,
            model: task.model,
          }, 'Grok generation completed successfully');
          await completeVideoTask(videoTaskId, {
            resultVideoUrl: result.videoUrl,
          });
          // Queue video for download and storage to S3/Minio
          await queueVideoStorage(videoTaskId, userId, result.videoUrl);
          await queueNotification(videoTaskId, userId, 'completed');
        } else if (result.status === 'failed' || result.status === 'timeout') {
          queueLogger.warn({
            videoTaskId,
            kieTaskId: kieResult.taskId,
            status: result.status,
            error: result.error,
            pollingTimeMs: pollingTime,
            model: task.model,
          }, 'Grok generation failed');
          
          await updateVideoTaskStatus(videoTaskId, 'failed', {
            errorMessage: result.error || 'Grok generation failed or timed out',
            errorCode: result.status === 'timeout' ? 'TIMEOUT' : 'GENERATION_FAILED',
          });
          await queueNotification(videoTaskId, userId, 'failed');
        }
      } else if (isSeedance || isWan || isKling) {
        // Seedance/Wan/Kling use Jobs API polling (same as Sora)
        const modelLabel = isSeedance ? 'Seedance' : isWan ? 'Wan' : 'Kling';
        const waitFn = isSeedance ? waitForSeedanceTaskCompletion : isWan ? waitForWanTaskCompletion : waitForKlingTaskCompletion;
        const result = await waitFn(kieResult.taskId, {
          pollingInterval: 30000,
          timeout: 600000,
        });
        const pollingTime = Date.now() - pollingStartTime;
        if (result.status === 'completed' && result.videoUrl) {
          queueLogger.info({
            videoTaskId,
            kieTaskId: kieResult.taskId,
            pollingTimeMs: pollingTime,
            pollingTimeSec: Math.round(pollingTime / 1000),
            videoUrl: result.videoUrl,
            model: task.model,
          }, `${modelLabel} generation completed successfully`);
          await completeVideoTask(videoTaskId, {
            resultVideoUrl: result.videoUrl,
          });
          await queueVideoStorage(videoTaskId, userId, result.videoUrl);
          await queueNotification(videoTaskId, userId, 'completed');
        } else if (result.status === 'failed' || result.status === 'timeout') {
          queueLogger.warn({
            videoTaskId,
            kieTaskId: kieResult.taskId,
            status: result.status,
            error: result.error,
            pollingTimeMs: pollingTime,
            model: task.model,
          }, `${modelLabel} generation failed`);
          await updateVideoTaskStatus(videoTaskId, 'failed', {
            errorMessage: result.error || `${modelLabel} generation failed or timed out`,
            errorCode: result.status === 'timeout' ? 'TIMEOUT' : 'GENERATION_FAILED',
          });
          await queueNotification(videoTaskId, userId, 'failed');
        }
      } else {
        // Veo polling
        const result = await waitForTaskCompletion(kieResult.taskId, {
          model: task.model as 'veo2' | 'veo3' | 'veo3_fast' | 'veo3_1' | 'veo3_1_fast',
          pollingInterval: 30000,
          timeout: 600000,
        });

        const pollingTime = Date.now() - pollingStartTime;

        if (result.status === 'completed' && result.videoUrls?.[0]) {
          queueLogger.info({
            videoTaskId,
            kieTaskId: kieResult.taskId,
            pollingTimeMs: pollingTime,
            pollingTimeSec: Math.round(pollingTime / 1000),
            videoUrlCount: result.videoUrls.length,
            model: task.model,
          }, 'Veo generation completed successfully');
          await completeVideoTask(videoTaskId, {
            resultVideoUrl: result.videoUrls[0],
          });
          // Queue video for download and storage to S3/Minio
          await queueVideoStorage(videoTaskId, userId, result.videoUrls[0]);
          await queueNotification(videoTaskId, userId, 'completed');
        } else if (result.status === 'failed' || result.status === 'timeout') {
          queueLogger.warn({
            videoTaskId,
            kieTaskId: kieResult.taskId,
            status: result.status,
            error: result.error,
            pollingTimeMs: pollingTime,
            model: task.model,
          }, 'Veo generation failed');
          
          await updateVideoTaskStatus(videoTaskId, 'failed', {
            errorMessage: result.error || 'Generation failed or timed out',
            errorCode: result.status === 'timeout' ? 'TIMEOUT' : 'GENERATION_FAILED',
          });
          await queueNotification(videoTaskId, userId, 'failed');
        }
      }

      // Create usage record
      await createUsageRecord({
        userId,
        videoTaskId,
        action: 'video_generation',
        creditsUsed: 1,
        metadata: { model: task.model, aspectRatio: task.aspectRatio },
      });

      const totalJobTime = Date.now() - jobStartTime;
      queueLogger.info({ 
        videoTaskId, 
        kieTaskId: kieResult.taskId,
        model: task.model,
        totalJobTimeMs: totalJobTime,
        totalJobTimeSec: Math.round(totalJobTime / 1000),
      }, 'Video generation job completed');
    },
    {
      connection: redis,
      concurrency: 5,
    }
  );

  worker.on('completed', (job) => {
    queueLogger.info({ 
      jobId: job.id,
      videoTaskId: job.data.videoTaskId,
    }, 'Video generation job completed successfully');
  });

  worker.on('failed', async (job, err) => {
    queueLogger.error({ 
      jobId: job?.id, 
      videoTaskId: job?.data.videoTaskId,
      error: err.message,
      stack: err.stack,
      attemptsMade: job?.attemptsMade,
      maxAttempts: job?.opts.attempts,
    }, 'Video generation job failed');
    
    if (job) {
      const { videoTaskId } = job.data;
      
      if (job.attemptsMade >= (job.opts.attempts || 3)) {
        queueLogger.error({
          videoTaskId,
          attemptsMade: job.attemptsMade,
        }, 'Max retries reached, marking task as failed');
        
        // Max retries reached, mark as failed
        await updateVideoTaskStatus(videoTaskId, 'failed', {
          errorMessage: err.message,
          errorCode: 'QUEUE_MAX_RETRIES',
        });
        
        // Queue notification
        await queueNotification(videoTaskId, job.data.userId, 'failed');
      } else {
        await incrementRetryCount(videoTaskId);
      }
    }
  });

  return worker;
};

// Notification Worker
export const createNotificationWorker = () => {
  const worker = new Worker<NotificationJobData>(
    QUEUE_NAMES.VIDEO_NOTIFICATION,
    async (job: Job<NotificationJobData>) => {
      const { videoTaskId, userId, type } = job.data;
      
      const task = await findVideoTaskById(videoTaskId);
      const user = await findUserById(userId);

      if (!task || !user) {
        queueLogger.warn({ videoTaskId, userId }, 'Task or user not found for notification');
        return;
      }

      if (!user.emailNotifications) {
        queueLogger.debug({ userId }, 'Email notifications disabled for user');
        return;
      }

      if (type === 'completed' && task.storedVideoPath) {
        const downloadUrl = await getSignedDownloadUrl(task.storedVideoPath, 86400);
        await sendVideoCompletedEmail(user.email, task.prompt.slice(0, 50), downloadUrl);
        await markVideoTaskNotified(videoTaskId);
      }

      queueLogger.info({ videoTaskId, type }, 'Notification sent');
    },
    {
      connection: redis,
      concurrency: 10,
    }
  );

  return worker;
};

// Video Storage Worker - Downloads videos from KIE AI and stores to S3/Minio
export const createVideoStorageWorker = () => {
  const worker = new Worker<VideoStorageJobData>(
    QUEUE_NAMES.VIDEO_STORAGE,
    async (job: Job<VideoStorageJobData>) => {
      const { videoTaskId, userId, videoUrl } = job.data;
      const startTime = Date.now();
      
      queueLogger.info({ 
        videoTaskId, 
        videoUrl: videoUrl.slice(0, 80),
      }, 'Starting video download and storage');

      try {
        // Download video from KIE AI temporary URL
        const { buffer, contentType, size } = await downloadVideo(videoUrl);
        
        const downloadTime = Date.now() - startTime;
        queueLogger.info({
          videoTaskId,
          size,
          sizeInMB: (size / (1024 * 1024)).toFixed(2),
          downloadTimeMs: downloadTime,
        }, 'Video downloaded, uploading to S3/Minio');
        
        // Generate storage path
        const storedPath = generateVideoPath(userId, videoTaskId, 'mp4');
        
        // Upload to S3/Minio
        await uploadFile(storedPath, buffer, contentType);
        
        const uploadTime = Date.now() - startTime - downloadTime;
        
        // Update task with stored path
        await updateVideoTask(videoTaskId, {
          storedVideoPath: storedPath,
          fileSize: size,
        });
        
        const publicUrl = getPublicUrl(storedPath);
        
        queueLogger.info({
          videoTaskId,
          storedPath,
          publicUrl,
          size,
          sizeInMB: (size / (1024 * 1024)).toFixed(2),
          downloadTimeMs: downloadTime,
          uploadTimeMs: uploadTime,
          totalTimeMs: Date.now() - startTime,
        }, 'Video stored successfully');
        
      } catch (error) {
        queueLogger.error({
          videoTaskId,
          error: error instanceof Error ? error.message : 'Unknown error',
          videoUrl: videoUrl.slice(0, 80),
        }, 'Failed to download and store video');
        throw error; // Let BullMQ handle retries
      }
    },
    {
      connection: redis,
      concurrency: 3, // Limit concurrent downloads to avoid overwhelming network
    }
  );

  worker.on('completed', (job) => {
    queueLogger.debug({ 
      jobId: job.id,
      videoTaskId: job.data.videoTaskId,
    }, 'Video storage job completed');
  });

  worker.on('failed', (job, err) => {
    queueLogger.error({ 
      jobId: job?.id, 
      videoTaskId: job?.data.videoTaskId,
      error: err.message,
    }, 'Video storage job failed');
  });

  return worker;
};

// Get queue statistics
export const getQueueStats = async () => {
  const [videoWaiting, videoActive, videoCompleted, videoFailed] = await Promise.all([
    videoGenerationQueue.getWaitingCount(),
    videoGenerationQueue.getActiveCount(),
    videoGenerationQueue.getCompletedCount(),
    videoGenerationQueue.getFailedCount(),
  ]);

  return {
    videoGeneration: {
      waiting: videoWaiting,
      active: videoActive,
      completed: videoCompleted,
      failed: videoFailed,
    },
    total: {
      queueDepth: videoWaiting,
      activeJobs: videoActive,
    },
  };
};

// Gracefully shutdown queues
export const shutdownQueues = async (): Promise<void> => {
  await videoGenerationQueue.close();
  await notificationQueue.close();
  await thumbnailQueue.close();
  await videoStorageQueue.close();
  queueLogger.info('All queues closed');
};
