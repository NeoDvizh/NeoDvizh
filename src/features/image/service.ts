import { z } from 'zod';
import {
  createImageTask,
  findImageTaskByIdAndUser,
  getUserImageTasks,
  cancelImageTask,
  deleteImageTask,
  updateImageTask,
} from '../../entities/image-task/repository';
import { getBestProviderForType, getModelPrice } from '../../entities/providers/repository';
import { deductCredits, addCredits } from '../../entities/user/repository';
import * as kieAi from '../kie-ai/images';
import * as waveSpeed from '../wavespeed';
import { getSignedDownloadUrl, deleteFile } from '../../shared/lib/s3';
import { createLogger } from '../../shared/lib/logger';
import { NotFoundError, QuotaExceededError, BadRequestError } from '../../shared/lib/errors';
const logger = createLogger('image-service');

export const textToImageSchema = z.object({
  prompt: z.string().min(3).max(5000),
  model: z.string().optional(),
  aspectRatio: z.enum(['1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '21:9', '5:4', '4:5', 'auto']).optional(),
  resolution: z.enum(['1K', '2K', '4K']).optional(),
  numImages: z.number().min(1).max(6).optional(),
  negativePrompt: z.string().max(5000).optional(),
  seed: z.number().optional(),
  guidanceScale: z.number().min(0).max(20).optional(),
  quality: z.enum(['basic', 'high', 'Basic', 'High']).optional(),
  maxImages: z.number().min(1).max(6).optional(),
  outputFormat: z.enum(['png', 'jpeg', 'jpg']).optional(),
  imageSize: z.string().optional(),
  numInferenceSteps: z.number().min(2).max(250).optional(),
  acceleration: z.enum(['none', 'regular', 'high', 'None', 'Regular', 'High']).optional(),
  enableTranslation: z.boolean().optional(),
  promptUpsampling: z.boolean().optional(),
  safetyTolerance: z.number().optional(),
});

export const imageToImageSchema = z.object({
  prompt: z.string().min(3).max(5000),
  imageUrls: z.array(z.string().url()).min(1).max(14),
  model: z.string().optional(),
  aspectRatio: z.enum(['1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '21:9', '5:4', '4:5', 'auto']).optional(),
  resolution: z.enum(['1K', '2K', '4K']).optional(),
  numImages: z.number().min(1).max(6).optional(),
  seed: z.number().optional(),
  negativePrompt: z.string().max(5000).optional(),
  guidanceScale: z.number().min(0).max(20).optional(),
  quality: z.enum(['basic', 'high', 'Basic', 'High']).optional(),
  maxImages: z.number().min(1).max(6).optional(),
  outputFormat: z.enum(['png', 'jpeg', 'jpg']).optional(),
  imageSize: z.string().optional(),
  strength: z.number().min(0).max(1).optional(),
  numInferenceSteps: z.number().min(2).max(250).optional(),
  acceleration: z.enum(['none', 'regular', 'high', 'None', 'Regular', 'High']).optional(),
  enableTranslation: z.boolean().optional(),
  promptUpsampling: z.boolean().optional(),
  safetyTolerance: z.number().optional(),
});

export const upscaleSchema = z.object({
  imageUrl: z.string().url(),
  model: z.enum(['topaz/image-upscale', 'recraft/crisp-upscale', 'grok-imagine/upscale']).optional(),
  upscaleFactor: z.enum(['1', '2', '4', '8']).optional(),
});

export const removeBackgroundSchema = z.object({ imageUrl: z.string().url() });

export const listImagesSchema = z.object({
  page: z.coerce.number().min(1).optional().default(1),
  limit: z.coerce.number().min(1).max(100).optional().default(20),
  status: z.enum(['queued', 'processing', 'completed', 'failed', 'cancelled']).optional(),
  operation: z.enum(['text-to-image', 'image-to-image', 'upscale', 'remove-background', 'edit']).optional(),
});

export type TextToImageInput = z.infer<typeof textToImageSchema>;
export type ImageToImageInput = z.infer<typeof imageToImageSchema>;
export type UpscaleInput = z.infer<typeof upscaleSchema>;
export type RemoveBackgroundInput = z.infer<typeof removeBackgroundSchema>;
export type ListImagesInput = z.infer<typeof listImagesSchema>;


// Helper to convert aspect ratio to WaveSpeed size format
function aspectRatioToSize(aspectRatio?: string, resolution?: string): string {
  const res = resolution === '2K' ? 1536 : resolution === '4K' ? 2048 : 1024;
  const ratioMap: Record<string, string> = {
    '1:1': `${res}*${res}`,
    '16:9': `${Math.round(res * 16/9)}*${res}`,
    '9:16': `${res}*${Math.round(res * 16/9)}`,
    '4:3': `${Math.round(res * 4/3)}*${res}`,
    '3:4': `${res}*${Math.round(res * 4/3)}`,
    '3:2': `${Math.round(res * 3/2)}*${res}`,
    '2:3': `${res}*${Math.round(res * 3/2)}`,
  };
  return ratioMap[aspectRatio || '1:1'] || `${res}*${res}`;
}

export const generateTextToImage = async (userId: string, input: TextToImageInput) => {
  logger.info({ userId, model: input.model }, 'Creating text-to-image task');
  
  // Get best provider for image generation
  const providerData = await getBestProviderForType('image');
  if (!providerData) throw new Error('No active image provider found');
  
  const providerName = providerData.provider?.name || 'kie_ai';
  logger.info({ provider: providerName }, 'Using provider');

  const price = await getModelPrice(input.model || 'seedream-v4', input.resolution);
  const hasCredits = await deductCredits(userId, price);
  if (!hasCredits) throw new QuotaExceededError('Insufficient credits', { required: price });

  try {
    const task = await createImageTask({
      userId, operation: 'text-to-image',
      model: (input.model as any) || 'bytedance/seedream-v4-text-to-image',
      prompt: input.prompt, negativePrompt: input.negativePrompt,
      aspectRatio: input.aspectRatio as any, resolution: input.resolution as any,
      numImages: input.numImages, seed: input.seed,
      status: 'processing', startedAt: new Date(),
    });

    let externalTaskId: string;

    if (providerName === 'wavespeed_ai') {
      // Use WaveSpeed API
      const wsResponse = await waveSpeed.createTextToImageTask({
        prompt: input.prompt,
        size: aspectRatioToSize(input.aspectRatio, input.resolution),
        negativePrompt: input.negativePrompt,
        seed: input.seed,
      });

      if (wsResponse.code !== 200) {
        await updateImageTask(task.id, { status: 'failed', errorMessage: wsResponse.message });
        throw new Error(wsResponse.message);
      }

      externalTaskId = wsResponse.data.id;
      await updateImageTask(task.id, { 
        kieTaskId: externalTaskId, providerName: 'wavespeed_ai',
        
      });
    } else {
      // Use KIE AI API (default)
      // Filter out undefined values
      const filterUndefined = (obj: any) => Object.fromEntries(Object.entries(obj).filter(([_, v]) => v !== undefined));
      const kieResponse = await kieAi.createTextToImageTask(filterUndefined({
        prompt: input.prompt,
        model: input.model as any,
        aspectRatio: input.aspectRatio as any,
        resolution: input.resolution as any,
        numImages: input.numImages,
        negativePrompt: input.negativePrompt,
        seed: input.seed,
        guidanceScale: input.guidanceScale,
        quality: input.quality as any,
        maxImages: input.maxImages,
        outputFormat: input.outputFormat as any,
        imageSize: input.imageSize as any,
        numInferenceSteps: input.numInferenceSteps,
        acceleration: input.acceleration as any,
        enableTranslation: input.enableTranslation,
        promptUpsampling: input.promptUpsampling,
        safetyTolerance: input.safetyTolerance,
      }) as any);

      if (kieResponse.code !== 200) {
        await updateImageTask(task.id, { status: 'failed', errorMessage: kieResponse.msg });
        throw new Error(kieResponse.msg);
      }

      externalTaskId = kieResponse.data.taskId;
      await updateImageTask(task.id, { 
        kieTaskId: externalTaskId, providerName: 'kie_ai',
        
      });
    }

    logger.info({ taskId: task.id, externalTaskId, provider: providerName }, 'Text-to-image task created');
    return { id: task.id, externalTaskId, status: 'processing', model: task.model, createdAt: task.createdAt };
  } catch (error) {
    await addCredits(userId, price);
    throw error;
  }
};
export const generateImageToImage = async (userId: string, input: ImageToImageInput) => {
  logger.info({ userId, model: input.model }, 'Creating image-to-image task');
  const price = await getModelPrice(input.model || 'flux-2/pro-image-to-image', input.resolution);
  const hasCredits = await deductCredits(userId, price);
  if (!hasCredits) throw new QuotaExceededError('Insufficient credits', { required: price });

  try {
    const task = await createImageTask({
      userId, operation: 'image-to-image',
      model: (input.model as any) || 'flux-2/pro-image-to-image',
      prompt: input.prompt, inputImageUrls: input.imageUrls,
      aspectRatio: input.aspectRatio as any, resolution: input.resolution as any,
      numImages: input.numImages, seed: input.seed,
      status: 'processing', startedAt: new Date(),
    });
    const filterUndefined = (obj: any) => Object.fromEntries(Object.entries(obj).filter(([_, v]) => v !== undefined));

    const kieResponse = await kieAi.createImageToImageTask(filterUndefined({
      prompt: input.prompt,
      imageUrls: input.imageUrls,
      model: input.model as any,
      aspectRatio: input.aspectRatio as any,
      resolution: input.resolution as any,
      maxImages: input.numImages,
      seed: input.seed,
      negativePrompt: input.negativePrompt,
      guidanceScale: input.guidanceScale,
      quality: input.quality as any,
      outputFormat: input.outputFormat as any,
      imageSize: input.imageSize as any,
      strength: input.strength,
      numInferenceSteps: input.numInferenceSteps,
      acceleration: input.acceleration as any,
      enableTranslation: input.enableTranslation,
      promptUpsampling: input.promptUpsampling,
      safetyTolerance: input.safetyTolerance,
      }) as any);

    if (kieResponse.code !== 200) {
      await updateImageTask(task.id, { status: 'failed', errorMessage: kieResponse.msg });
      throw new Error(kieResponse.msg);
    }

    await updateImageTask(task.id, { kieTaskId: kieResponse.data.taskId });
    return { id: task.id, kieTaskId: kieResponse.data.taskId, status: 'processing', model: task.model, createdAt: task.createdAt };
  } catch (error) {
    await addCredits(userId, price);
    throw error;
  }
};

export const upscaleImage = async (userId: string, input: UpscaleInput) => {
  logger.info({ userId, model: input.model }, 'Creating upscale task');
  const price = await getModelPrice('topaz-upscale-' + (input.upscaleFactor || '2') + 'k');
  const hasCredits = await deductCredits(userId, price);
  if (!hasCredits) throw new QuotaExceededError('Insufficient credits', { required: price });

  try {
    const task = await createImageTask({
      userId, operation: 'upscale',
      model: (input.model as any) || 'topaz/image-upscale',
      inputImageUrls: [input.imageUrl], upscaleFactor: input.upscaleFactor,
      status: 'processing', startedAt: new Date(),
    });

    const kieResponse = await createUpscaleTask({
      imageUrl: input.imageUrl, model: input.model as any, upscaleFactor: input.upscaleFactor as any,
    });

    if (kieResponse.code !== 200) {
      await updateImageTask(task.id, { status: 'failed', errorMessage: kieResponse.msg });
      throw new Error(kieResponse.msg);
    }

    await updateImageTask(task.id, { kieTaskId: kieResponse.data.taskId });
    return { id: task.id, kieTaskId: kieResponse.data.taskId, status: 'processing', model: task.model, createdAt: task.createdAt };
  } catch (error) {
    await addCredits(userId, price);
    throw error;
  }
};

export const removeImageBackground = async (userId: string, input: RemoveBackgroundInput) => {
  logger.info({ userId }, 'Creating remove-background task');
  const price = 1;
  const hasCredits = await deductCredits(userId, price);
  if (!hasCredits) throw new QuotaExceededError('Insufficient credits', { required: 1 });

  try {
    const task = await createImageTask({
      userId, operation: 'remove-background', model: 'recraft/remove-background',
      inputImageUrls: [input.imageUrl], status: 'processing', startedAt: new Date(),
    });

    const kieResponse = await createRemoveBackgroundTask({ imageUrl: input.imageUrl });

    if (kieResponse.code !== 200) {
      await updateImageTask(task.id, { status: 'failed', errorMessage: kieResponse.msg });
      throw new Error(kieResponse.msg);
    }

    await updateImageTask(task.id, { kieTaskId: kieResponse.data.taskId });
    return { id: task.id, kieTaskId: kieResponse.data.taskId, status: 'processing', createdAt: task.createdAt };
  } catch (error) {
    await addCredits(userId, price);
    throw error;
  }
};

export const getImageStatusService = async (userId: string, imageId: string) => {
  const task = await findImageTaskByIdAndUser(imageId, userId);
  if (!task) throw new NotFoundError('Image');

  if (task.status === 'processing' && task.kieTaskId) {
    let status: { status: string; imageUrls?: string[]; outputs?: string[]; error?: string };
    
    if (task.providerName === 'wavespeed_ai') {
      // Check WaveSpeed status
      status = await waveSpeed.getTaskStatus(task.kieTaskId);
      if (status.status === 'completed' && status.outputs) {
        await updateImageTask(task.id, { status: 'completed', resultImageUrls: status.outputs, completedAt: new Date() });
        return { id: task.id, status: 'completed', imageUrls: status.outputs, createdAt: task.createdAt, completedAt: new Date() };
      }
    } else {
      // Check KIE AI status (default)
      status = await kieAi.getImageTaskStatus(task.kieTaskId);
      if (status.status === 'completed' && status.imageUrls) {
        await updateImageTask(task.id, { status: 'completed', resultImageUrls: status.imageUrls, completedAt: new Date() });
        return { id: task.id, status: 'completed', imageUrls: status.imageUrls, createdAt: task.createdAt, completedAt: new Date() };
      }
    }
    
    if (status.status === 'failed') {
      await updateImageTask(task.id, { status: 'failed', errorMessage: status.error });
      return { id: task.id, status: 'failed', error: status.error, createdAt: task.createdAt };
    }
  }
  return { id: task.id, status: task.status, progress: task.progress, errorMessage: task.errorMessage, createdAt: task.createdAt, completedAt: task.completedAt };
};
export const getImage = async (userId: string, imageId: string) => {
  const task = await findImageTaskByIdAndUser(imageId, userId);
  if (!task) throw new NotFoundError('Image');

  let imageUrls: string[] | undefined;
  if (task.status === 'completed') {
    if (task.storedImagePaths?.length) {
      imageUrls = await Promise.all(task.storedImagePaths.map(path => getSignedDownloadUrl(path, 3600)));
    } else if (task.resultImageUrls) {
      imageUrls = task.resultImageUrls;
    }
  }

  return { id: task.id, status: task.status, operation: task.operation, model: task.model, prompt: task.prompt, aspectRatio: task.aspectRatio, resolution: task.resolution, width: task.width, height: task.height, imageUrls, createdAt: task.createdAt, completedAt: task.completedAt };
};

export const listImages = async (userId: string, input: ListImagesInput) => {
  const result = await getUserImageTasks({ userId, page: input.page, limit: input.limit, status: input.status as any, operation: input.operation as any });
  return {
    items: result.items.map(task => ({ id: task.id, status: task.status, operation: task.operation, model: task.model, prompt: task.prompt?.slice(0, 100), thumbnailUrl: task.resultImageUrls?.[0], createdAt: task.createdAt, completedAt: task.completedAt })),
    meta: result.meta,
  };
};

export const cancelImage = async (userId: string, imageId: string) => {
  const task = await findImageTaskByIdAndUser(imageId, userId);
  if (!task) throw new NotFoundError('Image');
  if (task.status !== 'queued') throw new BadRequestError('Can only cancel queued images');
  const cancelled = await cancelImageTask(imageId);
  await addCredits(userId, 1);
  return { id: cancelled.id, status: cancelled.status };
};

export const deleteImage = async (userId: string, imageId: string) => {
  const task = await findImageTaskByIdAndUser(imageId, userId);
  if (!task) throw new NotFoundError('Image');
  if (task.storedImagePaths) for (const path of task.storedImagePaths) await deleteFile(path).catch(() => {});
  await deleteImageTask(imageId);
};

export const getImageDownloadUrls = async (userId: string, imageId: string) => {
  const task = await findImageTaskByIdAndUser(imageId, userId);
  if (!task) throw new NotFoundError('Image');
  if (task.status !== 'completed') throw new BadRequestError('Image is not completed');
  if (!task.storedImagePaths?.length && !task.resultImageUrls?.length) throw new NotFoundError('Image files');
  const urls = task.storedImagePaths?.length ? await Promise.all(task.storedImagePaths.map(path => getSignedDownloadUrl(path, 3600))) : task.resultImageUrls!;
  return { downloadUrls: urls, expiresIn: 3600 };
};
