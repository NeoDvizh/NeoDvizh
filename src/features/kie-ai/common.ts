/**
 * KIE AI Common Utilities
 * 
 * Shared utility functions for all KIE AI integrations.
 */

import { kieAiLogger } from '../../shared/lib/logger';
import { KieAiError } from '../../shared/lib/errors';
import type { VideoDownloadResult } from './types';

/**
 * Download video from URL and return as buffer
 */
export const downloadVideo = async (videoUrl: string): Promise<VideoDownloadResult> => {
  kieAiLogger.info({ videoUrl }, 'Downloading video from URL');
  
  const startTime = Date.now();
  
  try {
    const response = await fetch(videoUrl);
    
    if (!response.ok) {
      throw new KieAiError(`Failed to download video: ${response.status} ${response.statusText}`, {
        videoUrl,
        status: response.status,
      });
    }
    
    const contentType = response.headers.get('content-type') || 'video/mp4';
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    const downloadTime = Date.now() - startTime;
    
    kieAiLogger.info({
      videoUrl,
      size: buffer.length,
      sizeInMB: (buffer.length / (1024 * 1024)).toFixed(2),
      contentType,
      downloadTimeMs: downloadTime,
    }, 'Video downloaded successfully');
    
    return {
      buffer,
      contentType,
      size: buffer.length,
    };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    
    kieAiLogger.error({ error, videoUrl }, 'Failed to download video');
    throw new KieAiError('Failed to download video', {
      videoUrl,
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
