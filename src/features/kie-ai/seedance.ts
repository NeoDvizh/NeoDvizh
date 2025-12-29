/**
 * Seedance API Client (ByteDance V1)
 * 
 * Text-to-video generation using Jobs API.
 * Models: v1-lite, v1-fast, v1-pro
 * Resolutions: 480p, 720p, 1080p
 * Durations: 5s, 10s
 */

import { env } from '../../shared/config/env';
import { kieAiLogger } from '../../shared/lib/logger';
import { KieAiError } from '../../shared/lib/errors';
import { KIE_AI_BASE_URL } from './helpers';
import type { SoraCreateTaskResponse, SoraStatusResponse, TaskCompletionResult } from './types';

// Seedance model variants
export type SeedanceVariant = 'lite' | 'fast' | 'pro';
export type SeedanceResolution = '480p' | '720p' | '1080p';
export type SeedanceDuration = '5' | '10';

// Map to API model names
// // const getModelName = (variant: SeedanceVariant, resolution: SeedanceResolution, duration: SeedanceDuration): string => {
// //   // API format: bytedance/v1-{variant}-text-to-video
// //   const resMap: Record<SeedanceResolution, string> = {
// //     '480p': '480',
// //     '720p': '720',
// //     '1080p': '1080',
// //   };
// //   return `bytedance/v1-${variant}-text-to-video`;
// // };

// Get resolution and duration for input
const getInputParams = (resolution: SeedanceResolution, duration: SeedanceDuration) => ({
  // Из документации: API ожидает "720p", "1080p" (со "p") и duration как строку
  resolution: resolution, // Оставляем как есть, с "p"
  duration: duration, // Оставляем как строку
});

/**
 * Create Seedance text-to-video task
 */
export const createSeedanceTextToVideoTask = async (params: {
  prompt: string;
  variant?: SeedanceVariant;
  resolution?: SeedanceResolution;
  duration?: SeedanceDuration;
  negativePrompt?: string;
  seed?: number;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    prompt,
    variant = 'lite',
    resolution = '720p',
    duration = '5',
    negativePrompt,
    seed,
    callBackUrl,
  } = params;
  const modelName = `bytedance/v1-${variant}-text-to-video`;
  const inputParams = getInputParams(resolution, duration);

  const payload: any = {
    model: modelName,
    input: {
      prompt,
      resolution: inputParams.resolution,
      duration: inputParams.duration,
    },
  };

  if (negativePrompt) payload.input.negative_prompt = negativePrompt;
  if (seed !== undefined) payload.input.seed = seed;
  if (callBackUrl) payload.callBackUrl = callBackUrl;

  const endpoint = `${KIE_AI_BASE_URL}/api/v1/jobs/createTask`;

  kieAiLogger.info({
    model: modelName,
    variant,
    resolution,
    duration,
    promptLength: prompt.length,
  }, 'Creating Seedance text-to-video task');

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
      kieAiLogger.error({ status: response.status, result, responseTime }, 'Seedance API error');
      throw new KieAiError(result.msg || `Seedance API returned ${response.status}`, { response: result });
    }

    kieAiLogger.info({ taskId: result.data.taskId, responseTime }, 'Seedance task created');
    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    kieAiLogger.error({ error }, 'Failed to create Seedance task');
    throw new KieAiError('Failed to connect to Seedance API', {
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * Create Seedance image-to-video task
 */
export const createSeedanceImageToVideoTask = async (params: {
  prompt: string;
  imageUrl: string;
  variant?: SeedanceVariant;
  resolution?: SeedanceResolution;
  duration?: SeedanceDuration;
  negativePrompt?: string;
  seed?: number;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    prompt,
    imageUrl,
    variant = 'lite',
    resolution = '720p',
    duration = '5',
    negativePrompt,
    seed,
    callBackUrl,
  } = params;

  // Image-to-video uses different model name pattern
  const modelName = `bytedance/v1-${variant}-image-to-video`;
  const inputParams = getInputParams(resolution, duration);

  const payload: any = {
    model: modelName,
    input: {
      prompt,
      image_url: imageUrl,
      resolution: inputParams.resolution,
      duration: inputParams.duration,
    },
  };

  if (negativePrompt) payload.input.negative_prompt = negativePrompt;
  if (seed !== undefined) payload.input.seed = seed;
  if (callBackUrl) payload.callBackUrl = callBackUrl;

  const endpoint = `${KIE_AI_BASE_URL}/api/v1/jobs/createTask`;

  kieAiLogger.info({
    model: modelName,
    variant,
    resolution,
    duration,
    promptLength: prompt.length,
    imageUrl: imageUrl.slice(0, 50),
  }, 'Creating Seedance image-to-video task');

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
      kieAiLogger.error({ status: response.status, result, responseTime }, 'Seedance I2V API error');
      throw new KieAiError(result.msg || `Seedance API returned ${response.status}`, { response: result });
    }

    kieAiLogger.info({ taskId: result.data.taskId, responseTime }, 'Seedance I2V task created');
    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    kieAiLogger.error({ error }, 'Failed to create Seedance I2V task');
    throw new KieAiError('Failed to connect to Seedance API', {
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Re-export Sora polling functions (same Jobs API)
export { getSoraTaskStatus as getSeedanceTaskStatus, waitForSoraTaskCompletion as waitForSeedanceTaskCompletion } from './sora';
