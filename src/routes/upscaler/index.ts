import { Elysia } from 'elysia';
import { createTopazUpscaleTask, waitForTopazUpscaleCompletion } from '../../features/kie-ai';
import type { TopazUpscaleFactor } from '../../features/kie-ai/types';
import { ApiResponse } from '../../shared/types';
import { kieAiLogger } from '../../shared/lib/logger';

export const upscalerRoutes = new Elysia({ prefix: '/upscaler' })
  .post('/upscale', async ({ body }): Promise<ApiResponse<{ videoUrl?: string; taskId?: string }>> => {
    const { videoUrl, upscaleFactor } = body as { 
      videoUrl?: string; 
      upscaleFactor?: TopazUpscaleFactor;
    };

    if (!videoUrl || typeof videoUrl !== 'string') {
      return {
        success: false,
        error: {
          code: 'INVALID_INPUT',
          message: 'videoUrl is required',
        },
      };
    }

    // Validate upscale factor
    const validFactors: TopazUpscaleFactor[] = ['1', '2', '4'];
    const factor: TopazUpscaleFactor = validFactors.includes(upscaleFactor as TopazUpscaleFactor) 
      ? (upscaleFactor as TopazUpscaleFactor) 
      : '2';

    try {
      kieAiLogger.info({ 
        videoUrl: videoUrl.slice(0, 80), 
        upscaleFactor: factor,
      }, 'Starting Topaz video upscale');

      const { taskId } = await createTopazUpscaleTask({ 
        videoUrl, 
        upscaleFactor: factor,
      });

      const result = await waitForTopazUpscaleCompletion(taskId, {
        pollingInterval: 30000,
        timeout: 600000, // 10 minutes
      });

      if (result.status === 'completed' && result.videoUrl) {
        kieAiLogger.info({ 
          taskId, 
          videoUrl: result.videoUrl.slice(0, 80),
        }, 'Topaz upscale completed successfully');

        return {
          success: true,
          data: {
            videoUrl: result.videoUrl,
            taskId,
          },
        };
      }

      kieAiLogger.warn({ taskId, status: result.status, error: result.error }, 'Topaz upscale failed');

      return {
        success: false,
        error: {
          code: result.status === 'timeout' ? 'TIMEOUT' : 'UPSCALE_FAILED',
          message: result.error || 'Video upscaling failed',
        },
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      kieAiLogger.error({ error: message }, 'Topaz upscale API error');

      return {
        success: false,
        error: {
          code: 'SERVER_ERROR',
          message,
        },
      };
    }
  });
