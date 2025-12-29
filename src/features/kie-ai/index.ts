/**
 * KIE AI Client Module
 * 
 * Exports for all KIE AI video generation services:
 * - Veo 3.1 (text-to-video, image-to-video, transitions, material)
 * - Runway (text-to-video, extend)
 * - Sora 2 (text-to-video, image-to-video, storyboard, watermark remover)
 */

// Types and interfaces
export * from './types';

// Helper utilities
export * from './helpers';

// Veo 3.1 API
export {
  createTextToVideoTask,
  createImageToVideoTask,
  createTransitionVideoTask,
  createMaterialVideoTask,
  getTaskStatus,
  waitForTaskCompletion,
  getTaskDetails,
  createVideoTask, // Legacy alias
} from './veo';

// Runway API
export {
  createRunwayVideoTask,
  extendRunwayVideo,
  getRunwayTaskStatus,
  waitForRunwayTaskCompletion,
} from './runway';

// Sora 2 API
export {
  createSoraTextToVideoTask,
  createSoraImageToVideoTask,
  createSoraStoryboardTask,
  createSoraWatermarkRemovalTask,
  getSoraTaskStatus,
  waitForSoraTaskCompletion,
  waitForSoraWatermarkRemoval,
} from './sora';

// Topaz API
export {
  createTopazUpscaleTask,
  getTopazTaskStatus,
  waitForTopazUpscaleCompletion,
} from './topaz';

// Grok Imagine API
export {
  createGrokTextToVideoTask,
  createGrokImageToVideoTask,
  getGrokTaskStatus,
  waitForGrokTaskCompletion,
} from './grok';

// Common utilities
export { downloadVideo } from './common';

// Re-export from legacy client for backwards compatibility
// This will be removed in a future version
export * from './client';

// Seedance API (ByteDance V1)
export {
  createSeedanceTextToVideoTask,
  createSeedanceImageToVideoTask,
  getSeedanceTaskStatus,
  waitForSeedanceTaskCompletion,
} from './seedance';

// Wan 2.6 API (Alibaba)
export {
  createWanTextToVideoTask,
  createWanImageToVideoTask,
  getWanTaskStatus,
  waitForWanTaskCompletion,
} from './wan';

// Kling 2.6 API
export {
  createKlingTextToVideoTask,
  createKlingImageToVideoTask,
  getKlingTaskStatus,
  waitForKlingTaskCompletion,
} from './kling';
