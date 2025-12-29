/**
 * Kling 2.6 API Client
 * 
 * Text-to-video generation using Jobs API.
 * Resolution: HD (fixed)
 * Durations: 5s, 10s
 * Audio: optional
 */

import { env } from '../../shared/config/env';
import { kieAiLogger } from '../../shared/lib/logger';
import { KieAiError } from '../../shared/lib/errors';
import { KIE_AI_BASE_URL } from './helpers';
import type { SoraCreateTaskResponse } from './types';

export type KlingDuration = '5' | '10';

/**
 * Create Kling 2.6 text-to-video task
 */
export const createKlingTextToVideoTask = async (params: {
  prompt: string;
  duration?: KlingDuration;
  enableAudio?: boolean;
  negativePrompt?: string;
  seed?: number;
  aspectRatio?: '16:9' | '9:16' | '1:1';
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    prompt,
    duration = '5',
    enableAudio = false,
    negativePrompt,
    seed,
    aspectRatio = '16:9',
    callBackUrl,
  } = params;

  const modelName = 'kling-2.6/text-to-video';

  const payload: any = {
    model: modelName,
    input: {
      prompt,
      duration: duration,
      aspect_ratio: aspectRatio,
    },
  };

  if (enableAudio) payload.input.enable_audio = true;
  if (negativePrompt) payload.input.negative_prompt = negativePrompt;
  if (seed !== undefined) payload.input.seed = seed;
  if (callBackUrl) payload.callBackUrl = callBackUrl;

  const endpoint = `${KIE_AI_BASE_URL}/api/v1/jobs/createTask`;

  kieAiLogger.info({
    model: modelName,
    duration,
    enableAudio,
    aspectRatio,
    promptLength: prompt.length,
  }, 'Creating Kling 2.6 text-to-video task');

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
      kieAiLogger.error({ status: response.status, result, responseTime }, 'Kling API error');
      throw new KieAiError(result.msg || `Kling API returned ${response.status}`, { response: result });
    }

    kieAiLogger.info({ taskId: result.data.taskId, responseTime }, 'Kling task created');
    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    kieAiLogger.error({ error }, 'Failed to create Kling task');
    throw new KieAiError('Failed to connect to Kling API', {
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * Create Kling 2.6 image-to-video task
 */
export const createKlingImageToVideoTask = async (params: {
  prompt: string;
  imageUrl: string;
  duration?: KlingDuration;
  enableAudio?: boolean;
  negativePrompt?: string;
  seed?: number;
  aspectRatio?: '16:9' | '9:16' | '1:1',
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    prompt,
    imageUrl,
    duration = '5',
    enableAudio = false,
    negativePrompt,
    seed,
    aspectRatio = '16:9',
    callBackUrl,
  } = params;

  const modelName = 'kling-2.6/image-to-video';

  const payload: any = {
    model: modelName,
    input: {
      prompt,
      image_url: imageUrl,
      duration: duration,
      aspect_ratio: aspectRatio,
    },
  };

  if (enableAudio) payload.input.enable_audio = true;
  if (negativePrompt) payload.input.negative_prompt = negativePrompt;
  if (seed !== undefined) payload.input.seed = seed;
  if (callBackUrl) payload.callBackUrl = callBackUrl;

  const endpoint = `${KIE_AI_BASE_URL}/api/v1/jobs/createTask`;

  kieAiLogger.info({
    model: modelName,
    duration,
    enableAudio,
    imageUrl: imageUrl.slice(0, 50),
  }, 'Creating Kling 2.6 image-to-video task');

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
      kieAiLogger.error({ status: response.status, result, responseTime }, 'Kling I2V API error');
      throw new KieAiError(result.msg || `Kling API returned ${response.status}`, { response: result });
    }

    kieAiLogger.info({ taskId: result.data.taskId, responseTime }, 'Kling I2V task created');
    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    kieAiLogger.error({ error }, 'Failed to create Kling I2V task');
    throw new KieAiError('Failed to connect to Kling API', {
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export { getSoraTaskStatus as getKlingTaskStatus, waitForSoraTaskCompletion as waitForKlingTaskCompletion } from './sora';
