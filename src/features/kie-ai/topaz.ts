/**
 * Topaz Video Upscaler API Client
 * 
 * Functions for Topaz video upscaling via the Jobs API.
 * Supports 1x, 2x, and 4x upscaling.
 */

import { env } from '../../shared/config/env';
import { kieAiLogger } from '../../shared/lib/logger';
import { KieAiError } from '../../shared/lib/errors';
import type {
  TopazUpscaleRequest,
  TopazUpscaleResponse,
  TopazUpscaleFactor,
  TaskCompletionResult,
} from './types';
import { KIE_AI_BASE_URL } from './helpers';
import { getSoraTaskStatus } from './sora';

// ==========================================
// Video Upscaling
// ==========================================

/**
 * Create a Topaz video upscale task
 * 
 * @param params.videoUrl - URL of the video to upscale (max 10MB, mp4/mov/mkv)
 * @param params.upscaleFactor - Factor to upscale by: '1' (1x), '2' (2x), '4' (4x)
 * @param params.callBackUrl - Optional callback URL for completion notifications
 */
export const createTopazUpscaleTask = async (params: {
  videoUrl: string;
  upscaleFactor?: TopazUpscaleFactor;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    videoUrl,
    upscaleFactor = '2',
    callBackUrl,
  } = params;

  // Warn if video URL is not publicly accessible
  if (videoUrl.includes('localhost') || videoUrl.includes('127.0.0.1')) {
    kieAiLogger.warn({
      videoUrl: videoUrl.slice(0, 80),
    }, 'Video URL uses localhost - KIE AI cannot access local URLs. Set S3_PUBLIC_URL to a publicly accessible domain.');
  }

  const payload: TopazUpscaleRequest = {
    model: 'topaz/video-upscale',
    input: {
      video_url: videoUrl,
      upscale_factor: upscaleFactor,
    },
  };

  if (callBackUrl) {
    payload.callBackUrl = callBackUrl;
  }

  const endpoint = `${KIE_AI_BASE_URL}/api/v1/jobs/createTask`;

  kieAiLogger.info({
    model: 'topaz/video-upscale',
    upscale_factor: upscaleFactor,
    videoUrlPreview: videoUrl.slice(0, 80),
  }, 'Creating Topaz video upscale task');

  kieAiLogger.debug({
    endpoint,
    payload: JSON.stringify(payload),
  }, 'Topaz upscale request payload');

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
    const result = await response.json() as TopazUpscaleResponse;

    if (!response.ok || result.code !== 200) {
      kieAiLogger.error({
        status: response.status,
        code: result.code,
        message: result.message,
        responseTime,
      }, 'Topaz upscale API error');
      throw new KieAiError(result.message || `Topaz API returned ${response.status}`, {
        response: result,
      });
    }

    kieAiLogger.info({
      taskId: result.data.taskId,
      responseTime,
      upscaleFactor,
    }, 'Topaz upscale task created successfully');

    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    kieAiLogger.error({ error: errorMessage }, 'Failed to create Topaz upscale task');
    throw new KieAiError('Failed to connect to Topaz API', {
      originalError: errorMessage,
    });
  }
};

// ==========================================
// Task Status and Polling
// ==========================================

/**
 * Get Topaz upscale task status
 * Uses the same Jobs API as Sora
 */
export const getTopazTaskStatus = getSoraTaskStatus;

/**
 * Poll for Topaz upscale task completion
 */
export const waitForTopazUpscaleCompletion = async (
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
  }, 'Starting Topaz upscale polling');

  while (Date.now() - startTime < timeout) {
    pollCount++;
    const elapsedMs = Date.now() - startTime;
    const elapsedSec = Math.round(elapsedMs / 1000);

    kieAiLogger.debug({
      taskId,
      pollCount,
      elapsedSec,
      remainingSec: Math.round((timeout - elapsedMs) / 1000),
    }, `Topaz polling attempt #${pollCount}`);

    const result = await getTopazTaskStatus(taskId);

    if (result.status === 'completed') {
      const totalTime = Date.now() - startTime;
      kieAiLogger.info({
        taskId,
        videoUrl: result.videoUrl,
        totalTimeMs: totalTime,
        totalTimeSec: Math.round(totalTime / 1000),
        pollCount,
      }, 'Topaz upscale completed successfully');
      return {
        status: 'completed',
        videoUrl: result.videoUrl,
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
      }, 'Topaz upscale failed during polling');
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
    }, 'Topaz upscale still processing, waiting...');

    await new Promise(resolve => setTimeout(resolve, pollingInterval));
  }

  const totalTime = Date.now() - startTime;
  kieAiLogger.warn({
    taskId,
    timeout,
    totalTimeMs: totalTime,
    pollCount,
  }, 'Topaz upscale polling timed out');
  return {
    status: 'timeout',
    error: 'Topaz upscale timed out',
  };
};
