/**
 * Wan 2.6 API Client (Alibaba)
 * 
 * Text-to-video generation using Jobs API.
 * Resolutions: 720p, 1080p
 * Durations: 5s, 10s, 15s
 */

import { env } from '../../shared/config/env';
import { kieAiLogger } from '../../shared/lib/logger';
import { KieAiError } from '../../shared/lib/errors';
import { KIE_AI_BASE_URL } from './helpers';
import type { SoraCreateTaskResponse } from './types';

export type WanResolution = '720p' | '1080p';
export type WanDuration = '5' | '10' | '15';

/**
 * Create Wan 2.6 text-to-video task
 */
export const createWanTextToVideoTask = async (params: {
  prompt: string;
  resolution?: WanResolution;
  duration?: WanDuration;
  negativePrompt?: string;
  seed?: number;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    prompt,
    resolution = '720p',
    duration = '5',
    negativePrompt,
    seed,
    callBackUrl,
  } = params;

  const modelName = 'wan/2-6-text-to-video';

  const payload: any = {
    model: modelName,
    input: {
      prompt,
      resolution: resolution,
      duration: duration,
    },
  };

  if (negativePrompt) payload.input.negative_prompt = negativePrompt;
  if (seed !== undefined) payload.input.seed = seed;
  if (callBackUrl) payload.callBackUrl = callBackUrl;

  const endpoint = `${KIE_AI_BASE_URL}/api/v1/jobs/createTask`;

  kieAiLogger.info({
    model: modelName,
    resolution,
    duration,
    promptLength: prompt.length,
  }, 'Creating Wan 2.6 text-to-video task');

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
    const result = await response.json() as SoraCreateTaskResponse;

    if (!response.ok || result.code !== 200) {
      kieAiLogger.error({ status: response.status, result, responseTime }, 'Wan API error');
      throw new KieAiError(result.msg || `Wan API returned ${response.status}`, { response: result });
    }

    kieAiLogger.info({ taskId: result.data.taskId, responseTime }, 'Wan task created');
    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    kieAiLogger.error({ error }, 'Failed to create Wan task');
    throw new KieAiError('Failed to connect to Wan API', {
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * Create Wan 2.6 image-to-video task
 */
export const createWanImageToVideoTask = async (params: {
  prompt: string;
  imageUrl: string;
  resolution?: WanResolution;
  duration?: WanDuration;
  negativePrompt?: string;
  seed?: number;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    prompt,
    imageUrl,
    resolution = '720p',
    duration = '5',
    negativePrompt,
    seed,
    callBackUrl,
  } = params;

  const modelName = 'wan/2-6-image-to-video';

  const payload: any = {
    model: modelName,
    input: {
      prompt,
      image_url: imageUrl,
      resolution: resolution,
      duration: duration,
    },
  };

  if (negativePrompt) payload.input.negative_prompt = negativePrompt;
  if (seed !== undefined) payload.input.seed = seed;
  if (callBackUrl) payload.callBackUrl = callBackUrl;

  const endpoint = `${KIE_AI_BASE_URL}/api/v1/jobs/createTask`;

  kieAiLogger.info({
    model: modelName,
    resolution,
    duration,
    imageUrl: imageUrl.slice(0, 50),
  }, 'Creating Wan 2.6 image-to-video task');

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
    const result = await response.json() as SoraCreateTaskResponse;

    if (!response.ok || result.code !== 200) {
      kieAiLogger.error({ status: response.status, result, responseTime }, 'Wan I2V API error');
      throw new KieAiError(result.msg || `Wan API returned ${response.status}`, { response: result });
    }

    kieAiLogger.info({ taskId: result.data.taskId, responseTime }, 'Wan I2V task created');
    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    kieAiLogger.error({ error }, 'Failed to create Wan I2V task');
    throw new KieAiError('Failed to connect to Wan API', {
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export { getSoraTaskStatus as getWanTaskStatus, waitForSoraTaskCompletion as waitForWanTaskCompletion } from './sora';
