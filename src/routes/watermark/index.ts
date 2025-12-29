import { Elysia } from 'elysia';
import { createSoraWatermarkRemovalTask, waitForSoraWatermarkRemoval } from '../../features/kie-ai';
import { ApiResponse } from '../../shared/types';
import { kieAiLogger } from '../../shared/lib/logger';

export const watermarkRoutes = new Elysia({ prefix: '/watermark' })
  .post('/remove', async ({ body }): Promise<ApiResponse<{ videoUrl?: string }>> => {
    const { videoUrl } = body as { videoUrl?: string };

    if (!videoUrl || typeof videoUrl !== 'string') {
      return {
        success: false,
        error: {
          code: 'INVALID_INPUT',
          message: 'videoUrl is required',
        },
      };
    }

    try {
      const { taskId } = await createSoraWatermarkRemovalTask({ videoUrl });

      const result = await waitForSoraWatermarkRemoval(taskId, {
        pollingInterval: 30000,
        timeout: 600000,
      });

      if (result.status === 'completed' && result.videoUrl) {
        return {
          success: true,
          data: {
            videoUrl: result.videoUrl,
          },
        };
      }

      kieAiLogger.warn({ taskId, status: result.status, error: result.error }, 'Sora watermark removal failed');

      return {
        success: false,
        error: {
          code: result.status === 'timeout' ? 'TIMEOUT' : 'GENERATION_FAILED',
          message: result.error || 'Watermark removal failed',
        },
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      kieAiLogger.error({ error: message }, 'Sora watermark removal API error');

      return {
        success: false,
        error: {
          code: 'SERVER_ERROR',
          message,
        },
      };
    }
  });
