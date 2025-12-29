/**
 * KIE AI API Types and Interfaces
 * 
 * Shared types for all KIE AI integrations:
 * - Veo 3.1 (text-to-video, image-to-video)
 * - Runway (text-to-video, image-to-video, extend)
 * - Sora 2 (text-to-video, image-to-video, storyboard, watermark remover)
 */

// ==========================================
// Common Response Types
// ==========================================

export interface GenerateResponse {
  code: number;
  msg: string;
  data: {
    taskId: string;
  };
}

// Veo 3.1 detailed response structure
export interface VeoResponseData {
  taskId: string;
  resultUrls: string[];
  originUrls?: string[]; // Original URLs when aspectRatio is not 16:9
  resolution?: string;
}

export interface RecordInfo {
  taskId: string;
  paramJson?: string;
  completeTime?: string;
  response?: VeoResponseData;
  successFlag: 0 | 1 | 2 | 3; // 0=generating, 1=success, 2=failed, 3=generation failed
  errorCode?: number; // 400=content policy, 500=internal error, 501=generation failed
  errorMessage?: string;
  createTime?: string;
  fallbackFlag?: boolean;
  // Legacy fields for backwards compatibility
  resultUrls?: string; // JSON string of video URLs (old format)
  prompt?: string;
  model?: string;
  createdAt?: string;
}

export interface StatusResponse {
  code: number;
  msg: string;
  data: RecordInfo;
}

// Legacy type aliases for backwards compatibility
export type VeoGenerateResponse = GenerateResponse;
export type VeoRecordInfo = RecordInfo;
export type VeoStatusResponse = StatusResponse;

// ==========================================
// Sora 2 API Types (Jobs API)
// ==========================================

// Sora 2 aspect ratio (different from Veo)
export type SoraAspectRatio = 'portrait' | 'landscape';

// Sora 2 duration (frames) - "10" = ~10 seconds, "15" = ~15 seconds
export type SoraDuration = '10' | '15';

// Sora 2 text-to-video request payload
export interface SoraTextToVideoInput {
  prompt: string;
  aspect_ratio: SoraAspectRatio;
  n_frames: SoraDuration;
  remove_watermark?: boolean;
}

// Sora 2 image-to-video request payload  
export interface SoraImageToVideoInput {
  image_urls: string[];  // Array of image URLs per KIE API docs
  prompt: string;
  aspect_ratio: SoraAspectRatio;
  n_frames: SoraDuration;
  remove_watermark?: boolean;
}

// Sora 2 create task request
export interface SoraCreateTaskRequest {
  model: 'sora-2-text-to-video' | 'sora-2-image-to-video' | 'sora-2-pro-storyboard' | 'sora-watermark-remover';
  input: SoraTextToVideoInput | SoraImageToVideoInput | SoraStoryboardInput | SoraWatermarkRemoverInput;
  callBackUrl?: string;
}

// Sora 2 create task response
export interface SoraCreateTaskResponse {
  code: number;
  msg: string;
  data: {
    taskId: string;
  };
}

// Sora 2 task state - API can return various state strings
export type SoraTaskState = 'waiting' | 'generating' | 'pending' | 'queued' | 'success' | 'completed' | 'fail' | 'failed' | 'error' | string;

// Sora 2 record info response
export interface SoraRecordInfo {
  taskId: string;
  model: string;
  state: SoraTaskState;
  input: SoraTextToVideoInput | SoraImageToVideoInput | SoraStoryboardInput;
  output?: {
    video_url?: string;
  };
  error?: string;
  failMsg?: string;
  failCode?: string | null;
  costTime?: number | null;
  created_at?: string;
  completed_at?: string;
  createTime?: number;
  completeTime?: number | null;
}

export interface SoraStatusResponse {
  code: number;
  msg: string;
  data: SoraRecordInfo;
}

// Sora Watermark Remover types
export interface SoraWatermarkRemoverInput {
  video_url: string;
}

export interface SoraWatermarkRemoverRequest {
  model: 'sora-watermark-remover';
  input: SoraWatermarkRemoverInput;
  callBackUrl?: string;
}

export type SoraWatermarkRemoverStatusResponse = SoraStatusResponse;

// Sora Storyboard types
// Note: Storyboard does NOT use shots - it uses image_urls as keyframes
// Duration options: 10, 15, 25 seconds
// Orientation: landscape or portrait

export type SoraStoryboardDuration = '10' | '15' | '25';
export type SoraStoryboardOrientation = 'landscape' | 'portrait';

export interface SoraStoryboardInput {
  n_frames: SoraStoryboardDuration;
  image_urls: string[];
  aspect_ratio: SoraStoryboardOrientation;
}

export interface SoraStoryboardRequest {
  model: 'sora-2-pro-storyboard';
  input: SoraStoryboardInput;
  callBackUrl?: string;
}

// ==========================================
// Runway API Types
// ==========================================

export interface RunwayGenerateResponse {
  code: number;
  msg: string;
  data: {
    taskId: string;
  };
}

export interface RunwayVideoInfo {
  videoId: string;
  videoUrl: string;
  imageUrl: string;
}

export interface RunwayRecordInfo {
  taskId: string;
  state: 'wait' | 'queueing' | 'generating' | 'success' | 'fail';
  generateTime?: string;
  videoInfo?: RunwayVideoInfo;
  failMsg?: string;
  expireFlag: 0 | 1;
}

export interface RunwayStatusResponse {
  code: number;
  msg: string;
  data: RunwayRecordInfo;
}

// ==========================================
// Veo 3.1 Specific Types
// ==========================================

// Generation type for Veo 3.1 image-to-video
export type Veo31GenerationType = 
  | 'IMAGE_2_VIDEO'                   // Single reference frame
  | 'FIRST_AND_LAST_FRAMES_2_VIDEO'   // Transition between first and last frames
  | 'REFERENCE_2_VIDEO';              // Material-to-video (Fast model only, 16:9 only)

// ==========================================
// Unified Task Status Types
// ==========================================

export interface TaskStatusResult {
  status: 'generating' | 'completed' | 'failed';
  successFlag?: number;
  videoUrls?: string[];
  originUrls?: string[];
  resolution?: string;
  errorCode?: number;
  error?: string;
  createTime?: string;
  completeTime?: string;
  rawData: RecordInfo;
}

export interface TaskCompletionResult {
  status: 'completed' | 'failed' | 'timeout';
  videoUrls?: string[];
  videoUrl?: string;
  thumbnailUrl?: string;
  error?: string;
}

export interface VideoDownloadResult {
  buffer: Buffer;
  contentType: string;
  size: number;
}

export interface TaskDetailsResult {
  taskId: string;
  status: 'generating' | 'completed' | 'failed';
  videoUrls?: string[];
  originUrls?: string[];
  resolution?: string;
  createTime?: string;
  completeTime?: string;
  errorCode?: number;
  errorMessage?: string;
  params?: Record<string, unknown>;
}

// ==========================================
// Topaz Video Upscaler Types (Jobs API)
// ==========================================

// Upscale factor options
export type TopazUpscaleFactor = '1' | '2' | '4';

// Topaz Video Upscale input
export interface TopazUpscaleInput {
  video_url: string;
  upscale_factor?: TopazUpscaleFactor;
}

export interface TopazUpscaleRequest {
  model: 'topaz/video-upscale';
  input: TopazUpscaleInput;
  callBackUrl?: string;
}

export interface TopazUpscaleResponse {
  code: number;
  message: string;
  data: {
    taskId: string;
  };
}

// Topaz status uses same Jobs API as Sora
export type TopazStatusResponse = SoraStatusResponse;

// ==========================================
// Grok Imagine Video Types (Jobs API)
// ==========================================

// Grok aspect ratio for text-to-video
export type GrokAspectRatio = '2:3' | '3:2' | '1:1';

// Grok mode options
export type GrokMode = 'fun' | 'normal' | 'spicy';

// Grok Text-to-Video input
export interface GrokTextToVideoInput {
  prompt: string;
  aspect_ratio?: GrokAspectRatio;
  mode?: GrokMode;
}

// Grok Image-to-Video input
export interface GrokImageToVideoInput {
  image_urls?: string[];  // External image URL (only one supported)
  task_id?: string;       // Task ID from previous Grok image generation
  index?: number;         // Index 0-5 when using task_id
  prompt?: string;
  mode?: GrokMode;
}

// Grok create task request
export interface GrokCreateTaskRequest {
  model: 'grok-imagine/text-to-video' | 'grok-imagine/image-to-video';
  input: GrokTextToVideoInput | GrokImageToVideoInput;
  callBackUrl?: string;
}

// Grok uses same response format as Sora
export type GrokCreateTaskResponse = SoraCreateTaskResponse;
export type GrokStatusResponse = SoraStatusResponse;
