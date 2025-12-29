import { getModelPrice } from '../../entities/providers/repository';
import { z } from 'zod';
import { mkdir, writeFile } from 'fs/promises';
import { join, dirname } from 'path';
import {
  createVideoTask,
  findVideoTaskByIdAndUser,
  getUserVideoTasks,
  cancelVideoTask,
  deleteVideoTask,
  updateVideoTask,
} from '../../entities/video-task/repository';
import { deductCredits, addCredits } from '../../entities/user/repository';
import { queueVideoGeneration } from '../video-queue/queue';
import {
  getSignedDownloadUrl,
  deleteFile,
  uploadFile,
  generateVideoPath,
} from '../../shared/lib/s3';
import { downloadVideo as downloadKieVideo, getTaskDetails } from '../kie-ai/client';
import { createLogger } from '../../shared/lib/logger';
import { env } from '../../shared/config/env';
import {
  NotFoundError,
  QuotaExceededError,
  BadRequestError,
} from '../../shared/lib/errors';

const logger = createLogger('video-service');

// Validation schemas
export const createVideoSchema = z.object({
  prompt: z.string().min(10, 'Prompt must be at least 10 characters').max(2000),
  model: z.string().optional(),
  aspectRatio: z.enum(['16:9', '9:16', '1:1', '4:3', '3:4', 'auto']).optional(),
  imageUrls: z.array(z.string().url()).optional(),
  notifyOnComplete: z.boolean().optional(),
  // Runway-specific options
  duration: z.enum(['5', '10']).optional(),
  quality: z.enum(['720p', '1080p']).optional(),
  // Veo 3.1 specific options
  generationType: z.enum(['TEXT_2_VIDEO', 'IMAGE_2_VIDEO', 'FIRST_AND_LAST_FRAMES_2_VIDEO', 'REFERENCE_2_VIDEO']).optional(),
  enableAudio: z.boolean().optional().default(true), // Veo 3.1: background audio enabled by default
  // Sora Storyboard specific options - images create keyframes, duration is total video length
  storyboardDuration: z.enum(['10', '15', '25']).optional(),
  storyboardOrientation: z.enum(['landscape', 'portrait']).optional(),
  storyboardDescriptions: z.array(z.string()).optional(), // Optional descriptions for each scene
  // Grok specific options
  grokMode: z.enum(['fun', 'normal', 'spicy']).optional(),
  // New advanced parameters
  watermark: z.string().optional(),
  seeds: z.number().optional(),
  enableTranslation: z.boolean().optional(),
});

export const listVideosSchema = z.object({
  page: z.coerce.number().min(1).optional().default(1),
  limit: z.coerce.number().min(1).max(100).optional().default(20),
  status: z.enum(['queued', 'processing', 'completed', 'failed', 'cancelled']).optional(),
});

export type CreateVideoInput = z.infer<typeof createVideoSchema>;
export type ListVideosInput = z.infer<typeof listVideosSchema>;

// Create a new video generation task
export const createVideo = async (
  userId: string,
  input: CreateVideoInput
) => {
  logger.info({ userId, model: input.model }, 'Creating video task');

  // Check user credits
  const price = await getModelPrice(input.model || 'runway-gen3');
  const hasCredits = await deductCredits(userId, price);
  if (!hasCredits) {
    throw new QuotaExceededError('Insufficient credits', {
      required: price,
      action: 'Upgrade your plan or wait for credit renewal',
    });
  }

  try {
    // Prepare metadata
    const metadata: Record<string, unknown> = {};
    
    // Storyboard specific metadata
    if (input.storyboardDuration) {
      metadata.storyboardDuration = input.storyboardDuration;
    }
    if (input.storyboardOrientation) {
      metadata.storyboardOrientation = input.storyboardOrientation;
    }
    if (input.storyboardDescriptions && input.storyboardDescriptions.length > 0) {
      metadata.storyboardDescriptions = input.storyboardDescriptions;
    }
    
    // Grok specific metadata
    if (input.grokMode) {
    }
    if (input.watermark !== undefined) {
      metadata.watermark = input.watermark;
    }
    if (input.seeds !== undefined) {
      metadata.seeds = input.seeds;
    }
    if (input.enableTranslation !== undefined) {
      metadata.enableTranslation = input.enableTranslation;
      metadata.grokMode = input.grokMode;
    }

    // Create video task in DB
    const task = await createVideoTask({
      userId,
      prompt: input.prompt,
      model: input.model as any,
      aspectRatio: input.aspectRatio as any,
      imageUrls: input.imageUrls,
      requestedDuration: input.duration,
      requestedQuality: input.quality as '720p' | '1080p' | undefined,
      notifyOnComplete: input.notifyOnComplete,
      metadata,
    });

    // Queue the generation job
    await queueVideoGeneration(task.id, userId);

    logger.info({ taskId: task.id, userId }, 'Video task created and queued');

    return {
      id: task.id,
      status: task.status,
      prompt: task.prompt,
      model: task.model,
      aspectRatio: task.aspectRatio,
      createdAt: task.createdAt,
    };
  } catch (error) {
    // Refund credits on error
    await addCredits(userId, price);
    throw error;
  }
};

// Get video status
export const getVideoStatus = async (userId: string, videoId: string) => {
  const task = await findVideoTaskByIdAndUser(videoId, userId);
  if (!task) {
    throw new NotFoundError('Video');
  }

  return {
    id: task.id,
    status: task.status,
    progress: task.progress,
    errorMessage: task.errorMessage,
    createdAt: task.createdAt,
    startedAt: task.startedAt,
    completedAt: task.completedAt,
  };
};

// Get video details
export const getVideo = async (userId: string, videoId: string) => {
  const task = await findVideoTaskByIdAndUser(videoId, userId);
  if (!task) {
    throw new NotFoundError('Video');
  }

  let videoUrl: string | undefined;
  let thumbnailUrl: string | undefined;

  if (task.status === 'completed') {
    // Priority: stored path (S3/Minio) > result URL (temporary KIE AI URL)
    if (task.storedVideoPath) {
      videoUrl = await getSignedDownloadUrl(task.storedVideoPath, 3600);
    } else if (task.resultVideoUrl) {
      videoUrl = task.resultVideoUrl;
    }

    if (task.storedThumbnailPath) {
      thumbnailUrl = await getSignedDownloadUrl(task.storedThumbnailPath, 3600);
    } else if (task.resultThumbnailUrl) {
      thumbnailUrl = task.resultThumbnailUrl;
    }
  }

  return {
    id: task.id,
    status: task.status,
    prompt: task.prompt,
    model: task.model,
    aspectRatio: task.aspectRatio,
    duration: task.resultDuration,
    width: task.width,
    height: task.height,
    fileSize: task.fileSize,
    videoUrl,
    thumbnailUrl,
    createdAt: task.createdAt,
    completedAt: task.completedAt,
  };
};

// List user videos
export const listVideos = async (userId: string, input: ListVideosInput) => {
  const result = await getUserVideoTasks({
    userId,
    page: input.page,
    limit: input.limit,
    status: input.status as any,
  });

  return {
    items: result.items.map((task) => ({
      id: task.id,
      status: task.status,
      prompt: task.prompt.slice(0, 100),
      model: task.model,
      aspectRatio: task.aspectRatio,
      thumbnailUrl: task.resultThumbnailUrl,
      createdAt: task.createdAt,
      completedAt: task.completedAt,
    })),
    meta: result.meta,
  };
};

// Cancel video task
export const cancelVideo = async (userId: string, videoId: string) => {
  const task = await findVideoTaskByIdAndUser(videoId, userId);
  if (!task) {
    throw new NotFoundError('Video');
  }

  if (task.status !== 'queued') {
    throw new BadRequestError('Can only cancel queued videos');
  }

  const cancelled = await cancelVideoTask(videoId);

  // Refund credits
  await addCredits(userId, 1);

  logger.info({ taskId: videoId, userId }, 'Video task cancelled');

  return { id: cancelled.id, status: cancelled.status };
};

// Delete video
export const deleteVideo = async (userId: string, videoId: string) => {
  const task = await findVideoTaskByIdAndUser(videoId, userId);
  if (!task) {
    throw new NotFoundError('Video');
  }

  // Delete stored files
  if (task.storedVideoPath) {
    await deleteFile(task.storedVideoPath).catch(() => {});
  }
  if (task.storedThumbnailPath) {
    await deleteFile(task.storedThumbnailPath).catch(() => {});
  }

  await deleteVideoTask(videoId);

  logger.info({ taskId: videoId, userId }, 'Video task deleted');
};

// Get download URL
export const getDownloadUrl = async (userId: string, videoId: string) => {
  const task = await findVideoTaskByIdAndUser(videoId, userId);
  if (!task) {
    throw new NotFoundError('Video');
  }

  if (task.status !== 'completed') {
    throw new BadRequestError('Video is not completed');
  }

  if (!task.storedVideoPath && !task.resultVideoUrl) {
    throw new NotFoundError('Video file');
  }

  const url = task.storedVideoPath
    ? await getSignedDownloadUrl(task.storedVideoPath, 3600)
    : task.resultVideoUrl!;

  return { downloadUrl: url, expiresIn: 3600 };
};

// Subscribe to completion notification
export const subscribeToNotification = async (userId: string, videoId: string) => {
  const task = await findVideoTaskByIdAndUser(videoId, userId);
  if (!task) {
    throw new NotFoundError('Video');
  }

  // Update notification preference
  // For now, this is a no-op as notification is enabled by default
  return { subscribed: true };
};

// Check KIE AI task status
export const checkKieAiTaskStatus = async (userId: string, videoId: string) => {
  const task = await findVideoTaskByIdAndUser(videoId, userId);
  if (!task) {
    throw new NotFoundError('Video');
  }

  if (!task.kieTaskId) {
    return {
      id: task.id,
      status: task.status,
      message: 'No external task ID found - task may be queued or using local processing',
    };
  }

  try {
    const details = await getTaskDetails(task.kieTaskId, task.model as any);
    
    logger.info({ 
      taskId: task.id, 
      kieTaskId: task.kieTaskId,
      status: details.status,
      hasVideos: (details.videoUrls?.length || 0) > 0,
    }, 'Retrieved KIE AI task status');

    return {
      id: task.id,
      kieTaskId: task.kieTaskId,
      localStatus: task.status,
      kieStatus: details.status,
      videoUrls: details.videoUrls,
      originUrls: details.originUrls,
      resolution: details.resolution,
      createTime: details.createTime,
      completeTime: details.completeTime,
      errorCode: details.errorCode,
      errorMessage: details.errorMessage,
    };
  } catch (error) {
    logger.error({ error, taskId: task.id }, 'Failed to check KIE AI task status');
    return {
      id: task.id,
      kieTaskId: task.kieTaskId,
      localStatus: task.status,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
};

// Download video from KIE AI and store locally/S3
export const downloadAndStoreVideo = async (userId: string, videoId: string) => {
  const task = await findVideoTaskByIdAndUser(videoId, userId);
  if (!task) {
    throw new NotFoundError('Video');
  }

  // Already stored?
  if (task.storedVideoPath) {
    const url = await getSignedDownloadUrl(task.storedVideoPath, 3600);
    return {
      id: task.id,
      storedPath: task.storedVideoPath,
      downloadUrl: url,
      alreadyStored: true,
    };
  }

  // Get the video URL from task or from KIE AI
  let videoUrl = task.resultVideoUrl;
  
  if (!videoUrl && task.kieTaskId) {
    const details = await getTaskDetails(task.kieTaskId, task.model as any);
    if (details.status !== 'completed' || !details.videoUrls?.length) {
      throw new BadRequestError('Video is not ready for download');
    }
    videoUrl = details.videoUrls[0];
  }

  if (!videoUrl) {
    throw new NotFoundError('Video URL');
  }

  logger.info({ taskId: task.id, videoUrl }, 'Starting video download and storage');

  // Download the video
  const { buffer, contentType, size } = await downloadKieVideo(videoUrl);
  
  // Determine storage method (S3 or filesystem)
  const useS3 = env.S3_ENDPOINT && env.S3_BUCKET;
  let storedPath: string;
  let downloadUrl: string;

  if (useS3) {
    // Store in S3/R2
    storedPath = generateVideoPath(userId, videoId, 'mp4');
    await uploadFile(storedPath, buffer, contentType);
    downloadUrl = await getSignedDownloadUrl(storedPath, 3600);
  } else {
    // Store on filesystem
    const videosDir = env.VIDEOS_DIR || './videos';
    storedPath = join(videosDir, userId, `${videoId}.mp4`);
    await mkdir(dirname(storedPath), { recursive: true });
    await writeFile(storedPath, buffer);
    downloadUrl = `/api/videos/${videoId}/file`; // Served via static route
  }

  // Update task record
  await updateVideoTask(videoId, {
    storedVideoPath: storedPath,
    fileSize: size,
  });

  logger.info({ 
    taskId: task.id, 
    storedPath, 
    size, 
    useS3 
  }, 'Video downloaded and stored successfully');

  return {
    id: task.id,
    storedPath,
    downloadUrl,
    size,
    alreadyStored: false,
  };
};

// Save uploaded video to filesystem or S3
export const saveUploadedVideo = async (
  userId: string,
  file: File,
  metadata?: { title?: string; description?: string }
): Promise<{
  id: string;
  storedPath: string;
  size: number;
  contentType: string;
}> => {
  const videoId = crypto.randomUUID();
  const contentType = file.type || 'video/mp4';
  const extension = contentType.split('/')[1] || 'mp4';
  
  const buffer = Buffer.from(await file.arrayBuffer());
  const size = buffer.length;

  logger.info({
    userId,
    videoId,
    originalName: file.name,
    size,
    contentType,
  }, 'Saving uploaded video');

  const useS3 = env.S3_ENDPOINT && env.S3_BUCKET;
  let storedPath: string;

  if (useS3) {
    storedPath = generateVideoPath(userId, videoId, extension);
    await uploadFile(storedPath, buffer, contentType);
  } else {
    const videosDir = env.VIDEOS_DIR || './videos';
    storedPath = join(videosDir, userId, `${videoId}.${extension}`);
    await mkdir(dirname(storedPath), { recursive: true });
    await writeFile(storedPath, buffer);
  }

  // Create a video task record for the uploaded video
  const task = await createVideoTask({
    userId,
    prompt: metadata?.title || file.name || 'Uploaded video',
    model: 'veo3_1', // Default, not really used for uploads
    aspectRatio: 'auto',
  });

  await updateVideoTask(task.id, {
    status: 'completed',
    storedVideoPath: storedPath,
    fileSize: size,
    completedAt: new Date(),
  });

  logger.info({
    taskId: task.id,
    userId,
    storedPath,
    size,
  }, 'Uploaded video saved successfully');

  return {
    id: task.id,
    storedPath,
    size,
    contentType,
  };
};
