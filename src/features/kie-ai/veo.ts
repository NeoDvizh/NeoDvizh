/**
 * Veo 3.1 API Client
 * 
 * Functions for Veo text-to-video and image-to-video generation.
 * Supports Veo 3.1 and Veo 3.1 Fast models.
 */

import { env } from '../../shared/config/env';
import { kieAiLogger } from '../../shared/lib/logger';
import { KieAiError } from '../../shared/lib/errors';
import { KIE_AI_STATUS } from '../../shared/config/constants';
import type { KieAiModel, AspectRatio } from '../../shared/types';
import type {
  GenerateResponse,
  StatusResponse,
  RecordInfo,
  Veo31GenerationType,
  TaskStatusResult,
  TaskCompletionResult,
  TaskDetailsResult,
} from './types';
import {
  KIE_AI_BASE_URL,
  isVeo31Model,
  getApiEndpoint,
} from './helpers';

// ==========================================
// Text-to-Video Generation
// ==========================================

/**
 * Create a text-to-video generation task
 */
export const createTextToVideoTask = async (params: {
  prompt: string;
  model?: KieAiModel;
  aspectRatio?: AspectRatio;
  duration?: '5' | '8';
  watermark?: string;
  callBackUrl?: string;
  seeds?: number;
  enableFallback?: boolean;
  enableTranslation?: boolean;
  enableAudio?: boolean; // Veo 3.1: background audio (enabled by default)
}): Promise<{ taskId: string }> => {
  const {
    prompt,
    model = 'veo3_1',
    aspectRatio = '16:9',
    duration = '8',
    watermark = '',
    callBackUrl,
    seeds,
    enableFallback = false,
    enableTranslation = true,
    enableAudio = true, // Veo 3.1 includes audio by default
  } = params;

  // Map internal model names to API model names
  const modelMapping: Record<string, string> = {
    'veo3_1': 'veo3',
    'veo3_1_fast': 'veo3_fast',
  };
  const apiModel = modelMapping[model] || model;

  const payload: Record<string, unknown> = {
    prompt,
    model: apiModel,
    aspectRatio,
    duration,
    watermark,
    enableFallback,
    enableTranslation,
    generationType: 'TEXT_2_VIDEO',
  };

  // Veo 3.1 specific: audio track support
  if (isVeo31Model(model)) {
    payload.enableAudio = enableAudio;
  }

  if (callBackUrl) payload.callBackUrl = callBackUrl;
  if (seeds !== undefined) payload.seeds = seeds;

  const modelLabel = isVeo31Model(model) ? 'Veo 3.1' : 'Veo';
  const endpoint = getApiEndpoint(model, 'generate');

  kieAiLogger.info({ 
    model, 
    aspectRatio, 
    duration, 
    apiType: modelLabel,
    enableAudio: isVeo31Model(model) ? enableAudio : undefined,
    enableTranslation,
    promptLength: prompt.length,
    promptPreview: prompt.slice(0, 100),
  }, `Creating ${modelLabel} text-to-video task`);

  kieAiLogger.debug({ 
    endpoint,
    payload: { ...payload, prompt: `${prompt.slice(0, 50)}...` },
  }, 'KIE AI request payload');

  const startTime = Date.now();

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.KIE_AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const responseTime = Date.now() - startTime;
    const result = await response.json() as GenerateResponse;

    kieAiLogger.debug({ 
      statusCode: response.status,
      responseTime,
      result,
    }, 'KIE AI response received');

    if (!response.ok || result.code !== 200) {
      kieAiLogger.error({ 
        status: response.status, 
        error: result,
        responseTime,
        model,
        endpoint,
      }, `${modelLabel} API error`);
      throw new KieAiError(result.msg || `API returned ${response.status}`, { response: result });
    }

    kieAiLogger.info({ 
      taskId: result.data.taskId,
      model,
      responseTime,
    }, `${modelLabel} task created successfully`);
    
    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    
    const responseTime = Date.now() - startTime;
    kieAiLogger.error({ 
      error: error instanceof Error ? error.message : error,
      responseTime,
      model,
      endpoint,
    }, `Failed to create ${modelLabel} task`);
    throw new KieAiError('Failed to connect to KIE AI', {
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// ==========================================
// Image-to-Video Generation
// ==========================================

/**
 * Create an image-to-video generation task
 */
export const createImageToVideoTask = async (params: {
  prompt: string;
  imageUrls: string[];
  model?: KieAiModel;
  aspectRatio?: AspectRatio;
  watermark?: string;
  callBackUrl?: string;
  seeds?: number;
  enableFallback?: boolean;
  enableTranslation?: boolean;
  enableAudio?: boolean;
  generationType?: Veo31GenerationType; // Explicit generation type override
}): Promise<{ taskId: string }> => {
  const {
    prompt,
    imageUrls,
    model = 'veo3_1',
    aspectRatio = '16:9',
    watermark = '',
    callBackUrl,
    seeds,
    enableFallback = false,
    enableTranslation = true,
    enableAudio = true,
    generationType: explicitGenerationType,
  } = params;

  // Determine generation type based on images or explicit override
  let generationType: Veo31GenerationType;
  
  if (explicitGenerationType) {
    generationType = explicitGenerationType;
  } else if (imageUrls.length === 2) {
    // Two images: use first and last frames mode (Veo 3.1 feature)
    generationType = 'FIRST_AND_LAST_FRAMES_2_VIDEO';
  } else {
    // Single image: standard image-to-video
    generationType = 'IMAGE_2_VIDEO';
  }

  // Warn if image URLs are not publicly accessible
  for (const url of imageUrls) {
    if (url.includes('localhost') || url.includes('127.0.0.1')) {
      kieAiLogger.warn({
        imageUrl: url.slice(0, 80),
      }, 'Image URL uses localhost - KIE AI cannot access local URLs. Set S3_PUBLIC_URL to a publicly accessible domain.');
      break;
    }
  }

  // Validate REFERENCE_2_VIDEO constraints (Veo 3.1 Fast only, 16:9 only)
  if (generationType === 'REFERENCE_2_VIDEO') {
    if (model !== 'veo3_1_fast') {
      throw new KieAiError('REFERENCE_2_VIDEO (material-to-video) is only supported with Veo 3.1 Fast model', {
        model,
        requiredModel: 'veo3_1_fast',
      });
    }
    if (aspectRatio !== '16:9') {
      throw new KieAiError('REFERENCE_2_VIDEO (material-to-video) only supports 16:9 aspect ratio', {
        aspectRatio,
        requiredAspectRatio: '16:9',
      });
    }
  }

  // Map internal model names to API model names
  const modelMapping: Record<string, string> = {
    'veo3_1': 'veo3',
    'veo3_1_fast': 'veo3_fast',
  };
  const apiModel = modelMapping[model] || model;

  const payload: Record<string, unknown> = {
    prompt,
    imageUrls,
    model: apiModel,
    aspectRatio,
    watermark,
    enableFallback,
    enableTranslation,
    generationType,
  };

  // Veo 3.1 specific: audio track support
  if (isVeo31Model(model)) {
    payload.enableAudio = enableAudio;
  }

  if (callBackUrl) payload.callBackUrl = callBackUrl;
  if (seeds !== undefined) payload.seeds = seeds;

  const modelLabel = isVeo31Model(model) ? 'Veo 3.1' : 'Veo';
  const endpoint = getApiEndpoint(model, 'generate');

  kieAiLogger.info({ 
    model, 
    aspectRatio, 
    imageCount: imageUrls.length, 
    generationType, 
    apiType: modelLabel,
    enableAudio: isVeo31Model(model) ? enableAudio : undefined,
    enableTranslation,
    promptLength: prompt.length,
    promptPreview: prompt.slice(0, 100),
    imageUrls,
  }, `Creating ${modelLabel} image-to-video task`);

  kieAiLogger.debug({ 
    endpoint,
    payload: { ...payload, prompt: `${prompt.slice(0, 50)}...` },
  }, 'KIE AI image-to-video request payload');

  const startTime = Date.now();

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.KIE_AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const responseTime = Date.now() - startTime;
    const result = await response.json() as GenerateResponse;

    kieAiLogger.debug({ 
      statusCode: response.status,
      responseTime,
      result,
    }, 'KIE AI image-to-video response received');

    if (!response.ok || result.code !== 200) {
      kieAiLogger.error({ 
        status: response.status, 
        error: result,
        responseTime,
        model,
        generationType,
        endpoint,
      }, `${modelLabel} API error`);
      throw new KieAiError(result.msg || `API returned ${response.status}`, { response: result });
    }

    kieAiLogger.info({ 
      taskId: result.data.taskId, 
      generationType,
      model,
      responseTime,
      imageCount: imageUrls.length,
    }, `${modelLabel} image-to-video task created successfully`);
    
    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    
    const responseTime = Date.now() - startTime;
    kieAiLogger.error({ 
      error: error instanceof Error ? error.message : error,
      responseTime,
      model,
      generationType,
      endpoint,
    }, `Failed to create ${modelLabel} image-to-video task`);
    throw new KieAiError('Failed to connect to KIE AI', {
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// ==========================================
// Specialized Generation Tasks
// ==========================================

/**
 * Veo 3.1: Create a first-and-last-frames-to-video task (transition video)
 */
export const createTransitionVideoTask = async (params: {
  prompt: string;
  firstFrameUrl: string;
  lastFrameUrl: string;
  model?: 'veo3_1' | 'veo3_1_fast';
  aspectRatio?: AspectRatio;
  watermark?: string;
  callBackUrl?: string;
  enableAudio?: boolean;
  enableTranslation?: boolean;
}): Promise<{ taskId: string }> => {
  const {
    prompt,
    firstFrameUrl,
    lastFrameUrl,
    model = 'veo3_1',
    aspectRatio = 'auto' as AspectRatio, // Auto-detect from images
    ...rest
  } = params;

  return createImageToVideoTask({
    prompt,
    imageUrls: [firstFrameUrl, lastFrameUrl],
    model,
    aspectRatio,
    generationType: 'FIRST_AND_LAST_FRAMES_2_VIDEO',
    ...rest,
  });
};

/**
 * Veo 3.1 Fast: Create a material-to-video task
 */
export const createMaterialVideoTask = async (params: {
  prompt: string;
  materialImageUrls: string[];
  watermark?: string;
  callBackUrl?: string;
  enableAudio?: boolean;
  enableTranslation?: boolean;
}): Promise<{ taskId: string }> => {
  const { prompt, materialImageUrls, ...rest } = params;

  // REFERENCE_2_VIDEO only works with Veo 3.1 Fast and 16:9
  return createImageToVideoTask({
    prompt,
    imageUrls: materialImageUrls,
    model: 'veo3_1_fast',
    aspectRatio: '16:9',
    generationType: 'REFERENCE_2_VIDEO',
    ...rest,
  });
};

// ==========================================
// Task Status and Polling
// ==========================================

/**
 * Get task status (polling) - tries Veo first, then Sora if not found
 */
export const getTaskStatus = async (taskId: string, model?: KieAiModel): Promise<TaskStatusResult> => {
  // If model is specified, use the appropriate endpoint directly
  const endpoints = model 
    ? [getApiEndpoint(model, 'record-info')]
    : [
        `${KIE_AI_BASE_URL}/api/v1/veo/record-info`,
        `${KIE_AI_BASE_URL}/api/v1/sora/record-info`,
      ];

  let lastError: Error | null = null;

  kieAiLogger.debug({ taskId, model, endpoints }, 'Checking task status');

  for (const baseEndpoint of endpoints) {
    const startTime = Date.now();
    try {
      const response = await fetch(
        `${baseEndpoint}?taskId=${taskId}`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${env.KIE_AI_API_KEY}`,
          },
        }
      );

      const responseTime = Date.now() - startTime;
      const result = await response.json() as StatusResponse;

      kieAiLogger.debug({ 
        taskId, 
        endpoint: baseEndpoint,
        statusCode: response.status,
        responseTime,
        successFlag: result.data?.successFlag,
        errorCode: result.data?.errorCode,
      }, 'Task status response');

      if (!response.ok || result.code !== 200) {
        // Try next endpoint
        lastError = new KieAiError(result.msg || `API returned ${response.status}`, { response: result });
        continue;
      }

      const data = result.data;
      
      // Parse status based on successFlag
      let status: 'generating' | 'completed' | 'failed';
      let videoUrls: string[] | undefined;
      let originUrls: string[] | undefined;
      let resolution: string | undefined;
      let error: string | undefined;

      switch (data.successFlag) {
        case KIE_AI_STATUS.GENERATING:
          status = 'generating';
          kieAiLogger.debug({ taskId, successFlag: data.successFlag }, 'Task still generating');
          break;
        case KIE_AI_STATUS.SUCCESS:
          status = 'completed';
          
          // Parse video URLs from new response format
          if (data.response?.resultUrls) {
            videoUrls = data.response.resultUrls;
            originUrls = data.response.originUrls;
            resolution = data.response.resolution;
          } else if (data.resultUrls) {
            // Legacy format: resultUrls as JSON string
            try {
              videoUrls = JSON.parse(data.resultUrls) as string[];
            } catch {
              videoUrls = [data.resultUrls];
            }
          }
          
          kieAiLogger.info({ 
            taskId, 
            successFlag: data.successFlag,
            videoUrlCount: videoUrls?.length,
            resolution,
            hasOriginUrls: !!originUrls?.length,
          }, 'Task completed successfully');
          break;
        case KIE_AI_STATUS.FAILED:
        case KIE_AI_STATUS.ERROR:
        default:
          status = 'failed';
          error = data.errorMessage || result.msg || 'Generation failed';
          kieAiLogger.warn({ 
            taskId, 
            successFlag: data.successFlag,
            errorCode: data.errorCode,
            error,
          }, 'Task failed');
          break;
      }

      return {
        status,
        successFlag: data.successFlag,
        videoUrls,
        originUrls,
        resolution,
        errorCode: data.errorCode,
        error,
        createTime: data.createTime,
        completeTime: data.completeTime,
        rawData: data,
      };
    } catch (error) {
      if (error instanceof KieAiError) {
        lastError = error;
        continue;
      }
      lastError = error instanceof Error ? error : new Error('Unknown error');
    }
  }

  kieAiLogger.error({ error: lastError, taskId }, 'Failed to get task status');
  throw new KieAiError('Failed to get task status', {
    taskId,
    originalError: lastError instanceof Error ? lastError.message : 'Unknown error',
  });
};

/**
 * Poll for task completion with timeout
 */
export const waitForTaskCompletion = async (
  taskId: string,
  options: {
    model?: KieAiModel;
    pollingInterval?: number; // ms, default 30000 (30s)
    timeout?: number; // ms, default 600000 (10 min)
  } = {}
): Promise<TaskCompletionResult> => {
  const { model, pollingInterval = 30000, timeout = 600000 } = options;
  const startTime = Date.now();
  let pollCount = 0;

  kieAiLogger.info({ 
    taskId, 
    model, 
    pollingInterval, 
    timeout,
    maxPolls: Math.ceil(timeout / pollingInterval),
  }, 'Starting polling for task completion');

  while (Date.now() - startTime < timeout) {
    pollCount++;
    const elapsedMs = Date.now() - startTime;
    const elapsedSec = Math.round(elapsedMs / 1000);

    kieAiLogger.debug({ 
      taskId, 
      pollCount,
      elapsedSec,
      remainingSec: Math.round((timeout - elapsedMs) / 1000),
    }, `Polling attempt #${pollCount}`);

    const result = await getTaskStatus(taskId, model);

    if (result.status === 'completed') {
      const totalTime = Date.now() - startTime;
      kieAiLogger.info({ 
        taskId, 
        videoUrls: result.videoUrls,
        totalTimeMs: totalTime,
        totalTimeSec: Math.round(totalTime / 1000),
        pollCount,
      }, 'Task completed successfully');
      return {
        status: 'completed',
        videoUrls: result.videoUrls,
      };
    }

    if (result.status === 'failed') {
      const totalTime = Date.now() - startTime;
      kieAiLogger.warn({ 
        taskId, 
        error: result.error,
        totalTimeMs: totalTime,
        pollCount,
      }, 'Task failed');
      return {
        status: 'failed',
        error: result.error,
      };
    }

    // Still generating, wait and poll again
    kieAiLogger.debug({ 
      taskId, 
      elapsedSec,
      nextPollInSec: pollingInterval / 1000,
    }, 'Task still generating, waiting...');
    await new Promise(resolve => setTimeout(resolve, pollingInterval));
  }

  const totalTime = Date.now() - startTime;
  kieAiLogger.warn({ 
    taskId, 
    timeout,
    totalTimeMs: totalTime,
    pollCount,
  }, 'Task polling timed out');
  return {
    status: 'timeout',
    error: 'Task generation timed out',
  };
};

/**
 * Get task details with full information
 */
export const getTaskDetails = async (taskId: string, model?: KieAiModel): Promise<TaskDetailsResult> => {
  const result = await getTaskStatus(taskId, model);
  
  let params: Record<string, unknown> | undefined;
  if (result.rawData.paramJson) {
    try {
      params = JSON.parse(result.rawData.paramJson);
    } catch {
      // Ignore parse errors
    }
  }
  
  return {
    taskId: result.rawData.taskId,
    status: result.status,
    videoUrls: result.videoUrls,
    originUrls: result.originUrls,
    resolution: result.resolution,
    createTime: result.createTime,
    completeTime: result.completeTime,
    errorCode: result.errorCode,
    errorMessage: result.error,
    params,
  };
};

// Legacy function for backwards compatibility
export const createVideoTask = createTextToVideoTask;
