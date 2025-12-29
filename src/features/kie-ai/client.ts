/**
 * KIE AI Client (Legacy Re-export)
 * 
 * This file re-exports everything from the decomposed modules
 * for backward compatibility. New code should import directly
 * from the specific modules.
 * 
 * Module structure:
 * - types.ts    - All TypeScript interfaces and types
 * - helpers.ts  - Model detection and format conversion utilities
 * - veo.ts      - Veo 3.1 text-to-video and image-to-video
 * - runway.ts   - Runway video generation and extension
 * - sora.ts     - Sora 2 text-to-video, image-to-video, storyboard, watermark
 * - common.ts   - Shared utilities (video download)
 */

// Re-export all types
export * from './types';

// Re-export helpers
export * from './helpers';

// Re-export Veo functions
export {
  createTextToVideoTask,
  createImageToVideoTask,
  createTransitionVideoTask,
  createMaterialVideoTask,
  getTaskStatus,
  waitForTaskCompletion,
  getTaskDetails,
  createVideoTask,
} from './veo';

// Re-export Runway functions
export {
  createRunwayVideoTask,
  extendRunwayVideo,
  getRunwayTaskStatus,
  waitForRunwayTaskCompletion,
} from './runway';

// Re-export Sora functions
export {
  createSoraTextToVideoTask,
  createSoraImageToVideoTask,
  createSoraStoryboardTask,
  createSoraWatermarkRemovalTask,
  getSoraTaskStatus,
  waitForSoraTaskCompletion,
  waitForSoraWatermarkRemoval,
} from './sora';

// Re-export Topaz functions
export {
  createTopazUpscaleTask,
  getTopazTaskStatus,
  waitForTopazUpscaleCompletion,
} from './topaz';

// Re-export Grok functions
export {
  createGrokTextToVideoTask,
  createGrokImageToVideoTask,
  getGrokTaskStatus,
  waitForGrokTaskCompletion,
} from './grok';

// Re-export common utilities
export { downloadVideo } from './common';

// Re-export Seedance functions
export {
  createSeedanceTextToVideoTask,
  createSeedanceImageToVideoTask,
  getSeedanceTaskStatus,
  waitForSeedanceTaskCompletion,
} from './seedance';

// Re-export Wan functions
export {
  createWanTextToVideoTask,
  createWanImageToVideoTask,
  getWanTaskStatus,
  waitForWanTaskCompletion,
} from './wan';

// Re-export Kling functions
export {
  createKlingTextToVideoTask,
  createKlingImageToVideoTask,
  getKlingTaskStatus,
  waitForKlingTaskCompletion,
} from './kling';
