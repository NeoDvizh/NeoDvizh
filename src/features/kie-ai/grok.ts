/**
 * Grok Imagine Video API Client
 * 
 * Functions for Grok video generation via the Jobs API:
 * - Text-to-video
 * - Image-to-video
 */

import { env } from '../../shared/config/env';
import { kieAiLogger } from '../../shared/lib/logger';
import { KieAiError } from '../../shared/lib/errors';
import type { AspectRatio } from '../../shared/types';
import type {
  GrokCreateTaskRequest,
  GrokCreateTaskResponse,
  GrokAspectRatio,
  GrokMode,
  GrokTextToVideoInput,
  GrokImageToVideoInput,
  SoraStatusResponse,
  SoraRecordInfo,
  TaskCompletionResult,
} from './types';
import { KIE_AI_BASE_URL } from './helpers';

// ==========================================
// Helpers
// ==========================================

/**
 * Convert app aspect ratio to Grok aspect ratio
 */
const toGrokAspectRatio = (aspectRatio: AspectRatio): GrokAspectRatio => {
  switch (aspectRatio) {
    case '9:16':
      return '2:3'; // Vertical
    case '16:9':
      return '3:2'; // Horizontal
    case '1:1':
      return '1:1'; // Square
    default:
      return '3:2'; // Default to horizontal
  }
};

// ==========================================
// Text-to-Video Generation
// ==========================================

/**
 * Create a Grok text-to-video task
 */
export const createGrokTextToVideoTask = async (params: {
  prompt: string;
  aspectRatio?: AspectRatio;
  mode?: GrokMode;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    prompt,
    aspectRatio = '16:9',
    mode = 'normal',
    callBackUrl,
  } = params;

  const grokAspectRatio = toGrokAspectRatio(aspectRatio);

  const payload: GrokCreateTaskRequest = {
    model: 'grok-imagine/text-to-video',
    input: {
      prompt,
      aspect_ratio: grokAspectRatio,
      mode,
    },
  };

  if (callBackUrl) {
    payload.callBackUrl = callBackUrl;
  }

  const endpoint = `${KIE_AI_BASE_URL}/api/v1/jobs/createTask`;

  kieAiLogger.info({
    model: 'grok-imagine/text-to-video',
    aspect_ratio: grokAspectRatio,
    mode,
    promptLength: prompt.length,
    promptPreview: prompt.slice(0, 100),
  }, 'Creating Grok text-to-video task');

  kieAiLogger.debug({
    endpoint,
    payload: { ...payload, input: { ...payload.input, prompt: `${prompt.slice(0, 50)}...` } },
  }, 'Grok request payload');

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
    const result = await response.json() as GrokCreateTaskResponse;

    kieAiLogger.debug({
      statusCode: response.status,
      responseTime,
      code: result.code,
    }, 'Grok API response received');

    if (!response.ok || result.code !== 200) {
      kieAiLogger.error({
        status: response.status,
        code: result.code,
        msg: result.msg,
        responseTime,
      }, 'Grok text-to-video API error');
      throw new KieAiError(result.msg || `Grok API returned ${response.status}`, {
        response: result,
      });
    }

    kieAiLogger.info({
      taskId: result.data.taskId,
      responseTime,
    }, 'Grok text-to-video task created successfully');

    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    kieAiLogger.error({ error: errorMessage }, 'Failed to create Grok text-to-video task');
    throw new KieAiError('Failed to connect to Grok API', {
      originalError: errorMessage,
    });
  }
};

// ==========================================
// Image-to-Video Generation
// ==========================================

/**
 * Create a Grok image-to-video task
 */
export const createGrokImageToVideoTask = async (params: {
  imageUrl: string;
  prompt?: string;
  mode?: GrokMode;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    imageUrl,
    prompt,
    mode = 'normal',
    callBackUrl,
  } = params;

  // Warn if image URL is not publicly accessible
  if (imageUrl.includes('localhost') || imageUrl.includes('127.0.0.1')) {
    kieAiLogger.warn({
      imageUrl: imageUrl.slice(0, 80),
    }, 'Image URL uses localhost - KIE AI cannot access local URLs. Set S3_PUBLIC_URL to a publicly accessible domain.');
  }

  // Note: When using external image_urls, Spicy mode is not supported
  const effectiveMode = mode === 'spicy' ? 'normal' : mode;
  if (mode === 'spicy') {
    kieAiLogger.warn({}, 'Spicy mode not supported with external images, switching to normal mode');
  }

  const input: GrokImageToVideoInput = {
    image_urls: [imageUrl],
    mode: effectiveMode,
  };

  if (prompt) {
    input.prompt = prompt;
  }

  const payload: GrokCreateTaskRequest = {
    model: 'grok-imagine/image-to-video',
    input,
  };

  if (callBackUrl) {
    payload.callBackUrl = callBackUrl;
  }

  const endpoint = `${KIE_AI_BASE_URL}/api/v1/jobs/createTask`;

  kieAiLogger.info({
    model: 'grok-imagine/image-to-video',
    mode: effectiveMode,
    imageUrl: imageUrl.slice(0, 50) + '...',
    promptLength: prompt?.length || 0,
  }, 'Creating Grok image-to-video task');

  kieAiLogger.debug({
    endpoint,
    payload: JSON.stringify(payload),
  }, 'Grok image-to-video full payload');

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
    const result = await response.json() as GrokCreateTaskResponse;

    if (!response.ok || result.code !== 200) {
      kieAiLogger.error({
        status: response.status,
        code: result.code,
        msg: result.msg,
        responseTime,
        fullResponse: JSON.stringify(result),
      }, 'Grok image-to-video API error');
      throw new KieAiError(result.msg || `Grok API returned ${response.status}`, {
        response: result,
      });
    }

    kieAiLogger.info({
      taskId: result.data.taskId,
      responseTime,
    }, 'Grok image-to-video task created successfully');

    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    kieAiLogger.error({ error: errorMessage }, 'Failed to create Grok image-to-video task');
    throw new KieAiError('Failed to connect to Grok API', {
      originalError: errorMessage,
    });
  }
};

// ==========================================
// Task Status and Polling
// ==========================================

/**
 * Get Grok task status
 */
export const getGrokTaskStatus = async (taskId: string): Promise<{
  status: 'generating' | 'completed' | 'failed';
  state: string;
  videoUrl?: string;
  error?: string;
  rawData: SoraRecordInfo;
}> => {
  const endpoint = `${KIE_AI_BASE_URL}/api/v1/jobs/recordInfo?taskId=${taskId}`;

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${env.KIE_AI_API_KEY}`,
      },
    });

    const result = await response.json() as SoraStatusResponse;

    if (!response.ok || result.code !== 200) {
      throw new KieAiError(result.msg || `Grok API returned ${response.status}`, {
        response: result,
      });
    }

    const data = result.data;

    let status: 'generating' | 'completed' | 'failed';
    let videoUrl: string | undefined;
    let error: string | undefined;

    switch (data.state) {
      case 'waiting':
      case 'generating':
      case 'pending':
      case 'queued':
        status = 'generating';
        break;
      case 'success':
      case 'completed':
        status = 'completed';
        // Video URL can be in different places
        videoUrl = data.output?.video_url;
        
        // Try parsing resultJson if output.video_url is not available
        if (!videoUrl && (data as any).resultJson) {
          try {
            const resultData = JSON.parse((data as any).resultJson);
            videoUrl = resultData.resultUrls?.[0];
            kieAiLogger.debug({
              taskId,
              parsedFromResultJson: true,
              videoUrl,
            }, 'Parsed video URL from resultJson');
          } catch (parseErr) {
            kieAiLogger.warn({
              taskId,
              resultJson: (data as any).resultJson,
              error: (parseErr as Error).message,
            }, 'Failed to parse resultJson');
          }
        }
        break;
      case 'fail':
      case 'failed':
      case 'error':
        status = 'failed';
        error = data.error || data.failMsg || 'Grok generation failed';
        break;
      default:
        kieAiLogger.warn({
          taskId,
          unknownState: data.state,
        }, 'Grok returned unknown state - treating as generating');
        status = 'generating';
        break;
    }

    if (status === 'failed') {
      kieAiLogger.warn({
        taskId,
        state: data.state,
        status,
        error,
      }, 'Grok task failed');
    } else {
      kieAiLogger.debug({
        taskId,
        state: data.state,
        status,
        hasVideoUrl: !!videoUrl,
      }, 'Grok task status retrieved');
    }

    return {
      status,
      state: data.state,
      videoUrl,
      error,
      rawData: data,
    };
  } catch (error) {
    if (error instanceof KieAiError) throw error;

    kieAiLogger.error({ error, taskId }, 'Failed to get Grok task status');
    throw new KieAiError('Failed to get Grok task status', {
      taskId,
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * Poll for Grok task completion
 */
export const waitForGrokTaskCompletion = async (
  taskId: string,
  options: {
    pollingInterval?: number;
    timeout?: number;
  } = {}
): Promise<TaskCompletionResult> => {
  const { pollingInterval = 30000, timeout = 600000 } = options; // 10 min default
  const startTime = Date.now();

  kieAiLogger.info({ taskId, pollingInterval, timeout }, 'Starting Grok polling');

  while (Date.now() - startTime < timeout) {
    const result = await getGrokTaskStatus(taskId);

    if (result.status === 'completed') {
      kieAiLogger.info({ taskId, videoUrl: result.videoUrl }, 'Grok task completed');
      return {
        status: 'completed',
        videoUrl: result.videoUrl,
      };
    }

    if (result.status === 'failed') {
      kieAiLogger.warn({ 
        taskId, 
        error: result.error,
      }, 'Grok task failed during polling');
      return {
        status: 'failed',
        error: result.error,
      };
    }

    kieAiLogger.debug({
      taskId,
      state: result.state,
      elapsed: Date.now() - startTime,
    }, 'Grok task still processing');

    await new Promise(resolve => setTimeout(resolve, pollingInterval));
  }

  kieAiLogger.warn({ taskId, timeout }, 'Grok task polling timed out');
  return {
    status: 'timeout',
    error: 'Grok task generation timed out',
  };
};
