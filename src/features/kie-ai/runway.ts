/**
 * Runway API Client
 * 
 * Functions for Runway video generation, extension, and status polling.
 */

import { env } from '../../shared/config/env';
import { kieAiLogger } from '../../shared/lib/logger';
import { KieAiError } from '../../shared/lib/errors';
import { RUNWAY_STATUS } from '../../shared/config/constants';
import type { AspectRatio, RunwayQuality, RunwayDuration } from '../../shared/types';
import type {
  RunwayGenerateResponse,
  RunwayStatusResponse,
  RunwayRecordInfo,
  TaskCompletionResult,
} from './types';
import { KIE_AI_BASE_URL } from './helpers';

// ==========================================
// Video Generation
// ==========================================

/**
 * Create a Runway text-to-video task
 */
export const createRunwayVideoTask = async (params: {
  prompt: string;
  duration?: RunwayDuration;
  quality?: RunwayQuality;
  aspectRatio?: AspectRatio;
  imageUrl?: string;
  waterMark?: string;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    prompt,
    duration = 5,
    quality = '720p',
    aspectRatio = '16:9',
    imageUrl,
    waterMark = '',
    callBackUrl,
  } = params;

  // Validate: 1080p only available for 5-second videos
  if (quality === '1080p' && duration === 10) {
    kieAiLogger.error({ quality, duration }, 'Runway validation error: 1080p only for 5s videos');
    throw new KieAiError('1080p quality is only available for 5-second videos');
  }

  // Warn if image URL is not publicly accessible
  if (imageUrl && (imageUrl.includes('localhost') || imageUrl.includes('127.0.0.1'))) {
    kieAiLogger.warn({
      imageUrl: imageUrl.slice(0, 80),
    }, 'Image URL uses localhost - Runway cannot access local URLs. Set S3_PUBLIC_URL.');
  }

  const payload: Record<string, unknown> = {
    prompt,
    duration,
    quality,
    aspectRatio,
    waterMark,
  };

  if (imageUrl) {
    payload.imageUrl = imageUrl;
  }

  if (callBackUrl) {
    payload.callBackUrl = callBackUrl;
  }

  const endpoint = `${KIE_AI_BASE_URL}/api/v1/runway/generate`;

  kieAiLogger.info({
    duration,
    quality,
    aspectRatio,
    hasImageUrl: !!imageUrl,
    promptLength: prompt.length,
    promptPreview: prompt.slice(0, 100),
  }, 'Creating Runway video task');

  kieAiLogger.debug({
    endpoint,
    payload: { ...payload, prompt: `${prompt.slice(0, 50)}...` },
  }, 'Runway request payload');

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
    const result = await response.json() as RunwayGenerateResponse;

    kieAiLogger.debug({
      statusCode: response.status,
      responseTime,
      code: result.code,
    }, 'Runway response received');

    if (!response.ok || result.code !== 200) {
      kieAiLogger.error({
        status: response.status,
        code: result.code,
        msg: result.msg,
        responseTime,
        fullResponse: JSON.stringify(result),
        sentPayload: JSON.stringify({ ...payload, prompt: `${prompt.slice(0, 50)}...` }),
      }, 'Runway API error');
      throw new KieAiError(result.msg || `API returned ${response.status}`, { response: result });
    }

    kieAiLogger.info({
      taskId: result.data.taskId,
      responseTime,
      duration,
      quality,
    }, 'Runway task created successfully');
    
    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    
    const responseTime = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    kieAiLogger.error({
      error: errorMessage,
      responseTime,
      endpoint,
    }, 'Failed to create Runway task');
    throw new KieAiError('Failed to connect to Runway API', {
      originalError: errorMessage,
    });
  }
};

// ==========================================
// Video Extension
// ==========================================

/**
 * Extend a Runway video
 */
export const extendRunwayVideo = async (params: {
  taskId: string;
  prompt: string;
  quality?: RunwayQuality;
}): Promise<{ taskId: string }> => {
  const { taskId, prompt, quality = '720p' } = params;
  const endpoint = `${KIE_AI_BASE_URL}/api/v1/runway/extend`;
  const payload = { taskId, prompt, quality };

  kieAiLogger.info({
    taskId,
    quality,
    promptLength: prompt.length,
    promptPreview: prompt.slice(0, 100),
  }, 'Extending Runway video');

  kieAiLogger.debug({ endpoint, payload: { ...payload, prompt: `${prompt.slice(0, 50)}...` } }, 'Runway extend request');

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
    const result = await response.json() as RunwayGenerateResponse;

    if (!response.ok || result.code !== 200) {
      kieAiLogger.error({
        status: response.status,
        code: result.code,
        msg: result.msg,
        responseTime,
        originalTaskId: taskId,
        fullResponse: JSON.stringify(result),
      }, 'Runway extend API error');
      throw new KieAiError(result.msg || `API returned ${response.status}`, { response: result });
    }

    kieAiLogger.info({
      originalTaskId: taskId,
      newTaskId: result.data.taskId,
      responseTime,
    }, 'Runway video extension started successfully');
    
    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    
    const responseTime = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    kieAiLogger.error({
      error: errorMessage,
      taskId,
      responseTime,
    }, 'Failed to extend Runway video');
    throw new KieAiError('Failed to extend Runway video', {
      originalError: errorMessage,
    });
  }
};

// ==========================================
// Task Status and Polling
// ==========================================

/**
 * Get Runway task status
 */
export const getRunwayTaskStatus = async (taskId: string): Promise<{
  status: 'generating' | 'completed' | 'failed';
  state: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  error?: string;
  rawData: RunwayRecordInfo;
}> => {
  const endpoint = `${KIE_AI_BASE_URL}/api/v1/runway/record-detail?taskId=${taskId}`;
  const startTime = Date.now();

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${env.KIE_AI_API_KEY}`,
      },
    });

    const responseTime = Date.now() - startTime;
    const result = await response.json() as RunwayStatusResponse;

    if (!response.ok || result.code !== 200) {
      kieAiLogger.error({
        taskId,
        status: response.status,
        code: result.code,
        msg: result.msg,
        responseTime,
        fullResponse: JSON.stringify(result),
      }, 'Runway status API error');
      throw new KieAiError(result.msg || `API returned ${response.status}`, { response: result });
    }

    const data = result.data;
    
    let status: 'generating' | 'completed' | 'failed';
    let videoUrl: string | undefined;
    let thumbnailUrl: string | undefined;
    let error: string | undefined;

    switch (data.state) {
      case RUNWAY_STATUS.WAIT:
      case RUNWAY_STATUS.QUEUEING:
      case RUNWAY_STATUS.GENERATING:
        status = 'generating';
        kieAiLogger.debug({ taskId, state: data.state, responseTime }, 'Runway task still generating');
        break;
      case RUNWAY_STATUS.SUCCESS:
        status = 'completed';
        videoUrl = data.videoInfo?.videoUrl;
        thumbnailUrl = data.videoInfo?.imageUrl;
        kieAiLogger.info({
          taskId,
          state: data.state,
          hasVideoUrl: !!videoUrl,
          hasThumbnail: !!thumbnailUrl,
          responseTime,
        }, 'Runway task completed');
        break;
      case RUNWAY_STATUS.FAIL:
      default:
        status = 'failed';
        error = data.failMsg || 'Generation failed';
        kieAiLogger.warn({
          taskId,
          state: data.state,
          failMsg: data.failMsg,
          error,
          responseTime,
          rawData: JSON.stringify(data),
        }, 'Runway task failed - check error details');
        break;
    }

    return {
      status,
      state: data.state,
      videoUrl,
      thumbnailUrl,
      error,
      rawData: data,
    };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    
    const responseTime = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    kieAiLogger.error({
      error: errorMessage,
      taskId,
      responseTime,
      endpoint,
    }, 'Failed to get Runway task status');
    throw new KieAiError('Failed to get Runway task status', {
      taskId,
      originalError: errorMessage,
    });
  }
};

/**
 * Poll for Runway task completion
 */
export const waitForRunwayTaskCompletion = async (
  taskId: string,
  options: {
    pollingInterval?: number;
    timeout?: number;
  } = {}
): Promise<TaskCompletionResult> => {
  const { pollingInterval = 30000, timeout = 600000 } = options;
  const startTime = Date.now();
  let pollCount = 0;

  kieAiLogger.info({
    taskId,
    pollingInterval,
    timeout,
    maxPolls: Math.ceil(timeout / pollingInterval),
  }, 'Starting Runway polling');

  while (Date.now() - startTime < timeout) {
    pollCount++;
    const elapsedMs = Date.now() - startTime;
    const elapsedSec = Math.round(elapsedMs / 1000);

    kieAiLogger.debug({
      taskId,
      pollCount,
      elapsedSec,
      remainingSec: Math.round((timeout - elapsedMs) / 1000),
    }, `Runway polling attempt #${pollCount}`);

    const result = await getRunwayTaskStatus(taskId);

    if (result.status === 'completed') {
      const totalTime = Date.now() - startTime;
      kieAiLogger.info({
        taskId,
        videoUrl: result.videoUrl,
        thumbnailUrl: result.thumbnailUrl,
        totalTimeMs: totalTime,
        totalTimeSec: Math.round(totalTime / 1000),
        pollCount,
      }, 'Runway task completed successfully');
      return {
        status: 'completed',
        videoUrl: result.videoUrl,
        thumbnailUrl: result.thumbnailUrl,
      };
    }

    if (result.status === 'failed') {
      const totalTime = Date.now() - startTime;
      kieAiLogger.warn({
        taskId,
        error: result.error,
        rawData: JSON.stringify(result.rawData),
        totalTimeMs: totalTime,
        pollCount,
      }, 'Runway task failed during polling');
      return {
        status: 'failed',
        error: result.error,
      };
    }

    kieAiLogger.debug({
      taskId,
      state: result.state,
      elapsedSec,
      nextPollInSec: pollingInterval / 1000,
    }, 'Runway task still processing, waiting...');
    await new Promise(resolve => setTimeout(resolve, pollingInterval));
  }

  const totalTime = Date.now() - startTime;
  kieAiLogger.warn({
    taskId,
    timeout,
    totalTimeMs: totalTime,
    pollCount,
  }, 'Runway task polling timed out');
  return {
    status: 'timeout',
    error: 'Task generation timed out',
  };
};
