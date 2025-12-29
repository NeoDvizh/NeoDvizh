/**
 * Sora 2 API Client
 * 
 * Functions for Sora 2 video generation via the Jobs API:
 * - Text-to-video
 * - Image-to-video
 * - Storyboard
 * - Watermark remover
 */

import { env } from '../../shared/config/env';
import { kieAiLogger } from '../../shared/lib/logger';
import { KieAiError } from '../../shared/lib/errors';
import type { AspectRatio } from '../../shared/types';
import type {
  SoraCreateTaskRequest,
  SoraCreateTaskResponse,
  SoraStatusResponse,
  SoraRecordInfo,
  SoraTaskState,
  SoraStoryboardRequest,
  SoraStoryboardDuration,
  SoraStoryboardOrientation,
  SoraImageToVideoInput,
  SoraWatermarkRemoverRequest,
  TaskCompletionResult,
} from './types';
import { KIE_AI_BASE_URL, toSoraAspectRatio, toSoraDuration } from './helpers';

// ==========================================
// Text-to-Video Generation
// ==========================================

/**
 * Create a Sora 2 text-to-video task
 */
export const createSoraTextToVideoTask = async (params: {
  prompt: string;
  aspectRatio?: AspectRatio;
  duration?: '5' | '8';
  removeWatermark?: boolean;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    prompt,
    aspectRatio = '16:9',
    duration = '8',
    removeWatermark = true,
    callBackUrl,
  } = params;

  const soraAspectRatio = toSoraAspectRatio(aspectRatio);
  const soraDuration = toSoraDuration(duration);

  const payload: SoraCreateTaskRequest = {
    model: 'sora-2-text-to-video',
    input: {
      prompt,
      aspect_ratio: soraAspectRatio,
      n_frames: soraDuration,
      remove_watermark: removeWatermark,
    },
  };

  if (callBackUrl) {
    payload.callBackUrl = callBackUrl;
  }

  const endpoint = `${KIE_AI_BASE_URL}/api/v1/jobs/createTask`;

  kieAiLogger.info({
    model: 'sora-2-text-to-video',
    aspect_ratio: soraAspectRatio,
    n_frames: soraDuration,
    promptLength: prompt.length,
    promptPreview: prompt.slice(0, 100),
  }, 'Creating Sora 2 text-to-video task');

  kieAiLogger.debug({
    endpoint,
    payload: { ...payload, input: { ...payload.input, prompt: `${prompt.slice(0, 50)}...` } },
  }, 'Sora 2 request payload');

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

    kieAiLogger.debug({
      statusCode: response.status,
      responseTime,
      code: result.code,
    }, 'Sora 2 API response received');

    if (!response.ok || result.code !== 200) {
      kieAiLogger.error({
        status: response.status,
        code: result.code,
        msg: result.msg,
        responseTime,
      }, 'Sora 2 API error');
      throw new KieAiError(result.msg || `Sora 2 API returned ${response.status}`, {
        response: result,
      });
    }

    kieAiLogger.info({
      taskId: result.data.taskId,
      responseTime,
    }, 'Sora 2 text-to-video task created successfully');

    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    kieAiLogger.error({ error: errorMessage }, 'Failed to create Sora 2 text-to-video task');
    throw new KieAiError('Failed to connect to Sora 2 API', {
      originalError: errorMessage,
    });
  }
};

// ==========================================
// Image-to-Video Generation
// ==========================================

/**
 * Create a Sora 2 image-to-video task
 */
export const createSoraImageToVideoTask = async (params: {
  imageUrl: string;
  prompt: string;
  aspectRatio?: AspectRatio;
  duration?: '5' | '8';
  removeWatermark?: boolean;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    imageUrl,
    prompt,
    aspectRatio = '16:9',
    duration = '8',
    removeWatermark = true,
    callBackUrl,
  } = params;

  // Warn if image URL is not publicly accessible
  if (imageUrl.includes('localhost') || imageUrl.includes('127.0.0.1')) {
    kieAiLogger.warn({
      imageUrl: imageUrl.slice(0, 80),
    }, 'Image URL uses localhost - KIE AI cannot access local URLs. Set S3_PUBLIC_URL to a publicly accessible domain.');
  }

  const soraAspectRatio = toSoraAspectRatio(aspectRatio);
  const soraDuration = toSoraDuration(duration);

  const payload: SoraCreateTaskRequest = {
    model: 'sora-2-image-to-video',
    input: {
      image_urls: [imageUrl],  // KIE API expects array
      prompt,
      aspect_ratio: soraAspectRatio,
      n_frames: soraDuration,
      remove_watermark: removeWatermark,
    } as SoraImageToVideoInput,
  };

  if (callBackUrl) {
    payload.callBackUrl = callBackUrl;
  }

  const endpoint = `${KIE_AI_BASE_URL}/api/v1/jobs/createTask`;

  kieAiLogger.info({
    model: 'sora-2-image-to-video',
    aspect_ratio: soraAspectRatio,
    n_frames: soraDuration,
    imageUrl: imageUrl.slice(0, 50) + '...',
    promptLength: prompt.length,
    promptPreview: prompt.slice(0, 100),
  }, 'Creating Sora 2 image-to-video task');

  // Explicitly log the payload to debug the image_url issue
  kieAiLogger.debug({
    endpoint,
    payload: JSON.stringify(payload),
  }, 'Sora 2 image-to-video full payload');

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
      kieAiLogger.error({
        status: response.status,
        code: result.code,
        msg: result.msg,
        responseTime,
        fullResponse: JSON.stringify(result),
        sentPayload: JSON.stringify(payload),
      }, 'Sora 2 image-to-video API error');
      throw new KieAiError(result.msg || `Sora 2 API returned ${response.status}`, {
        response: result,
      });
    }

    kieAiLogger.info({
      taskId: result.data.taskId,
      responseTime,
    }, 'Sora 2 image-to-video task created successfully');

    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    kieAiLogger.error({ error: errorMessage }, 'Failed to create Sora 2 image-to-video task');
    throw new KieAiError('Failed to connect to Sora 2 API', {
      originalError: errorMessage,
    });
  }
};

// ==========================================
// Storyboard Generation
// ==========================================

/**
 * Create a Sora Storyboard task
 * 
 * Storyboard creates video from a sequence of images (keyframes).
 * Each image becomes a scene in the final video, with AI-generated transitions between them.
 * 
 * @param imageUrls - Array of image URLs (up to 10)
 * @param duration - Total video duration: '10', '15', or '25' seconds
 * @param orientation - Video orientation: 'landscape' or 'portrait'
 */
export const createSoraStoryboardTask = async (params: {
  imageUrls: string[];
  duration?: SoraStoryboardDuration;
  orientation?: SoraStoryboardOrientation;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    imageUrls,
    duration = '15',
    orientation = 'landscape',
    callBackUrl,
  } = params;

  if (imageUrls.length === 0) {
    throw new KieAiError('At least one image is required for Storyboard', {
      imageCount: 0,
    });
  }

  if (imageUrls.length > 10) {
    throw new KieAiError('Maximum 10 images allowed for Storyboard', {
      imageCount: imageUrls.length,
    });
  }

  const payload: SoraStoryboardRequest = {
    model: 'sora-2-pro-storyboard',
    input: {
      n_frames: duration,
      image_urls: imageUrls,
      aspect_ratio: orientation,
    },
  };

  if (callBackUrl) {
    payload.callBackUrl = callBackUrl;
  }

  const endpoint = `${KIE_AI_BASE_URL}/api/v1/jobs/createTask`;

  kieAiLogger.info({
    model: 'sora-2-pro-storyboard',
    n_frames: duration,
    orientation,
    imageCount: imageUrls.length,
    imageUrlPreviews: imageUrls.map(url => url.slice(0, 50) + '...'),
  }, 'Creating Sora Storyboard task');

  kieAiLogger.debug({
    endpoint,
    payload: JSON.stringify(payload),
  }, 'Sora Storyboard request payload');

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
      kieAiLogger.error({
        status: response.status,
        code: result.code,
        msg: result.msg,
        responseTime,
      }, 'Sora Storyboard API error');
      throw new KieAiError(result.msg || `Sora Storyboard API returned ${response.status}`, {
        response: result,
      });
    }

    kieAiLogger.info({
      taskId: result.data.taskId,
      responseTime,
    }, 'Sora Storyboard task created successfully');

    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    kieAiLogger.error({ error: errorMessage }, 'Failed to create Sora Storyboard task');
    throw new KieAiError('Failed to connect to Sora Storyboard API', {
      originalError: errorMessage,
    });
  }
};

// ==========================================
// Watermark Remover
// ==========================================

/**
 * Create a Sora watermark removal task
 */
export const createSoraWatermarkRemovalTask = async (params: {
  videoUrl: string;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const { videoUrl, callBackUrl } = params;

  const payload: SoraWatermarkRemoverRequest = {
    model: 'sora-watermark-remover',
    input: {
      video_url: videoUrl,
    },
  };

  if (callBackUrl) {
    payload.callBackUrl = callBackUrl;
  }

  const endpoint = `${KIE_AI_BASE_URL}/api/v1/jobs/createTask`;

  kieAiLogger.info({
    model: 'sora-watermark-remover',
    videoUrlPreview: videoUrl.slice(0, 80),
  }, 'Creating Sora watermark removal task');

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
      kieAiLogger.error({
        status: response.status,
        code: result.code,
        msg: result.msg,
        responseTime,
      }, 'Sora watermark remover API error');
      throw new KieAiError(result.msg || `Sora watermark remover API returned ${response.status}`, {
        response: result,
      });
    }

    kieAiLogger.info({
      taskId: result.data.taskId,
      responseTime,
    }, 'Sora watermark removal task created successfully');

    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    kieAiLogger.error({ error: errorMessage }, 'Failed to create Sora watermark removal task');
    throw new KieAiError('Failed to connect to Sora watermark remover API', {
      originalError: errorMessage,
    });
  }
};

// ==========================================
// Task Status and Polling
// ==========================================

/**
 * Get Sora 2 task status
 */
export const getSoraTaskStatus = async (taskId: string): Promise<{
  status: 'generating' | 'completed' | 'failed';
  state: SoraTaskState;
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
      throw new KieAiError(result.msg || `Sora 2 API returned ${response.status}`, {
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
        // Video URL can be in different places depending on API response format
        videoUrl = data.output?.video_url;
        
        // Try parsing resultJson if output.video_url is not available
        if (!videoUrl && (data as any).resultJson) {
          try {
            const resultData = JSON.parse((data as any).resultJson);
            // Use resultUrls (without watermark) first, fallback to resultWaterMarkUrls
            videoUrl = resultData.resultUrls?.[0] || resultData.resultWaterMarkUrls?.[0];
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
        error = data.error || data.failMsg || 'Sora 2 generation failed';
        break;
      default:
        // Unknown state - log it but don't fail immediately, treat as still generating
        kieAiLogger.warn({
          taskId,
          unknownState: data.state,
          rawData: JSON.stringify(data),
        }, 'Sora 2 returned unknown state - treating as generating');
        status = 'generating';
        break;
    }

    // Log differently based on status
    if (status === 'failed') {
      kieAiLogger.warn({
        taskId,
        state: data.state,
        status,
        error,
        rawData: JSON.stringify(data),
      }, 'Sora 2 task failed - check error details');
    } else {
      kieAiLogger.debug({
        taskId,
        state: data.state,
        status,
        hasVideoUrl: !!videoUrl,
      }, 'Sora 2 task status retrieved');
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

    kieAiLogger.error({ error, taskId }, 'Failed to get Sora 2 task status');
    throw new KieAiError('Failed to get Sora 2 task status', {
      taskId,
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * Poll for Sora 2 task completion
 */
export const waitForSoraTaskCompletion = async (
  taskId: string,
  options: {
    pollingInterval?: number;
    timeout?: number;
  } = {}
): Promise<TaskCompletionResult> => {
  const { pollingInterval = 30000, timeout = 900000 } = options; // Sora may take longer, 15 min default
  const startTime = Date.now();

  kieAiLogger.info({ taskId, pollingInterval, timeout }, 'Starting Sora 2 polling');

  while (Date.now() - startTime < timeout) {
    const result = await getSoraTaskStatus(taskId);

    if (result.status === 'completed') {
      kieAiLogger.info({ taskId, videoUrl: result.videoUrl }, 'Sora 2 task completed');
      return {
        status: 'completed',
        videoUrl: result.videoUrl,
      };
    }

    if (result.status === 'failed') {
      kieAiLogger.warn({ 
        taskId, 
        error: result.error,
        rawData: JSON.stringify(result.rawData),
      }, 'Sora 2 task failed during polling');
      return {
        status: 'failed',
        error: result.error,
      };
    }

    kieAiLogger.debug({
      taskId,
      state: result.state,
      elapsed: Date.now() - startTime,
    }, 'Sora 2 task still processing');

    await new Promise(resolve => setTimeout(resolve, pollingInterval));
  }

  kieAiLogger.warn({ taskId, timeout }, 'Sora 2 task polling timed out');
  return {
    status: 'timeout',
    error: 'Sora 2 task generation timed out',
  };
};

/**
 * Poll for Sora watermark removal completion
 */
export const waitForSoraWatermarkRemoval = async (
  taskId: string,
  options: {
    pollingInterval?: number;
    timeout?: number;
  } = {}
): Promise<TaskCompletionResult> => {
  const { pollingInterval = 30000, timeout = 600000 } = options;
  const startTime = Date.now();

  kieAiLogger.info({ taskId, pollingInterval, timeout }, 'Starting Sora watermark removal polling');

  while (Date.now() - startTime < timeout) {
    const result = await getSoraTaskStatus(taskId);

    if (result.status === 'completed') {
      kieAiLogger.info({ taskId, videoUrl: result.videoUrl }, 'Sora watermark removal completed');
      return {
        status: 'completed',
        videoUrl: result.videoUrl,
      };
    }

    if (result.status === 'failed') {
      kieAiLogger.warn({ taskId, error: result.error }, 'Sora watermark removal failed');
      return {
        status: 'failed',
        error: result.error,
      };
    }

    kieAiLogger.debug({
      taskId,
      state: result.state,
      elapsed: Date.now() - startTime,
    }, 'Sora watermark removal still processing');

    await new Promise(resolve => setTimeout(resolve, pollingInterval));
  }

  kieAiLogger.warn({ taskId, timeout }, 'Sora watermark removal polling timed out');
  return {
    status: 'timeout',
    error: 'Sora watermark removal timed out',
  };
};
