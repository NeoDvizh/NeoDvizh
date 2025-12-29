// Application Constants
export const APP_NAME = 'MoyAI';
export const APP_VERSION = '1.0.0';

// Video Task Statuses
export const VIDEO_STATUS = {
  QUEUED: 'queued',
  PROCESSING: 'processing',
  COMPLETED: 'completed',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
} as const;

export type VideoStatus = (typeof VIDEO_STATUS)[keyof typeof VIDEO_STATUS];

// User Roles
export const USER_ROLES = {
  USER: 'user',
  ADMIN: 'admin',
  SUPERADMIN: 'superadmin',
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

// User Plans
export const USER_PLANS = {
  FREE: 'free',
  PRO: 'pro',
  ENTERPRISE: 'enterprise',
} as const;

export type UserPlan = (typeof USER_PLANS)[keyof typeof USER_PLANS];

// Token Types
export const TOKEN_TYPES = {
  EMAIL_VERIFICATION: 'email_verification',
  PASSWORD_RESET: 'password_reset',
} as const;

export type TokenType = (typeof TOKEN_TYPES)[keyof typeof TOKEN_TYPES];

// KIE AI / Veo & Sora Models (Video Generation)
export const KIE_AI_MODELS = {
  // Veo 3.1 Models (latest)
  VEO3_1: 'veo3_1',           // Veo 3.1 Quality — flagship model, highest fidelity
  VEO3_1_FAST: 'veo3_1_fast', // Veo 3.1 Fast — cost-efficient variant
  // Veo Legacy Models
  VEO2: 'veo2',
  VEO3: 'veo3',
  VEO3_FAST: 'veo3_fast',
  // Sora Models
  SORA2: 'sora2',
  SORA2_PRO: 'sora2-pro',
  SORA_STORYBOARD: 'sora-2-pro-storyboard',
  // Runway Models
  RUNWAY: 'runway',

  // Seedance V1 Models (ByteDance)
  SEEDANCE_V1_LITE: 'seedance-v1-lite',
  SEEDANCE_V1_LITE_I2V: 'seedance-v1-lite-i2v',
  SEEDANCE_V1_PRO: 'seedance-v1-pro',
  SEEDANCE_V1_PRO_I2V: 'seedance-v1-pro-i2v',
  // Wan 2.6 Models (Alibaba)
  WAN_2_6: 'wan2.6-text-to-video',
  WAN_2_6_I2V: 'wan2.6-image-to-video',
  // Kling 2.6 Models
  KLING_2_6: 'kling2.6-text-to-video',
  KLING_2_6_I2V: 'kling2.6-image-to-video',
  KLING_2_6_AUDIO: 'kling2.6-text-to-video-audio',
} as const;

export type KieAiModel = (typeof KIE_AI_MODELS)[keyof typeof KIE_AI_MODELS];

// Suno Models (Music Generation)
export const SUNO_MODELS = {
  V3_5: 'V3_5',
  V4: 'V4',
  V4_5: 'V4_5',
  V4_5PLUS: 'V4_5PLUS',
  V4_5ALL: 'V4_5ALL',
  V5: 'V5',
} as const;

export type SunoModel = (typeof SUNO_MODELS)[keyof typeof SUNO_MODELS];

// Runway Quality Options
export const RUNWAY_QUALITY = {
  HD_720P: '720p',
  FULL_HD_1080P: '1080p',
} as const;

export type RunwayQuality = (typeof RUNWAY_QUALITY)[keyof typeof RUNWAY_QUALITY];

// Runway Duration Options
export const RUNWAY_DURATION = {
  SHORT: 5,
  LONG: 10,
} as const;

export type RunwayDuration = (typeof RUNWAY_DURATION)[keyof typeof RUNWAY_DURATION];

// Aspect Ratios
export const ASPECT_RATIOS = {
  LANDSCAPE: '16:9',
  PORTRAIT: '9:16',
  SQUARE: '1:1',
  TRADITIONAL: '4:3',
  PORTRAIT_TRADITIONAL: '3:4',
  AUTO: 'auto', // Veo 3.1: automatically matches aspect ratio based on uploaded image
} as const;

export type AspectRatio = (typeof ASPECT_RATIOS)[keyof typeof ASPECT_RATIOS];

// KIE AI Generation Types
export const GENERATION_TYPES = {
  TEXT_2_VIDEO: 'TEXT_2_VIDEO',                             // Text-to-video: using text prompts only
  IMAGE_2_VIDEO: 'IMAGE_2_VIDEO',                           // Image-to-video: single reference frame
  FIRST_AND_LAST_FRAMES_2_VIDEO: 'FIRST_AND_LAST_FRAMES_2_VIDEO', // First and last frames to video: transition between two images
  REFERENCE_2_VIDEO: 'REFERENCE_2_VIDEO',                   // Material-to-video: based on material images (Veo 3.1 Fast only, 16:9 only)
} as const;

export type GenerationType = (typeof GENERATION_TYPES)[keyof typeof GENERATION_TYPES];

// KIE AI Success Flags (Veo/Sora)
export const KIE_AI_STATUS = {
  GENERATING: 0,
  SUCCESS: 1,
  FAILED: 2,
  ERROR: 3,
} as const;

// Suno Task Status
export const SUNO_STATUS = {
  PENDING: 'PENDING',
  TEXT_SUCCESS: 'TEXT_SUCCESS',
  FIRST_SUCCESS: 'FIRST_SUCCESS',
  SUCCESS: 'SUCCESS',
  CREATE_TASK_FAILED: 'CREATE_TASK_FAILED',
  GENERATE_AUDIO_FAILED: 'GENERATE_AUDIO_FAILED',
  CALLBACK_EXCEPTION: 'CALLBACK_EXCEPTION',
  SENSITIVE_WORD_ERROR: 'SENSITIVE_WORD_ERROR',
} as const;

export type SunoStatus = (typeof SUNO_STATUS)[keyof typeof SUNO_STATUS];

// Runway Task Status
export const RUNWAY_STATUS = {
  WAIT: 'wait',
  QUEUEING: 'queueing',
  GENERATING: 'generating',
  SUCCESS: 'success',
  FAIL: 'fail',
} as const;

export type RunwayStatus = (typeof RUNWAY_STATUS)[keyof typeof RUNWAY_STATUS];

// Queue Names
export const QUEUE_NAMES = {
  VIDEO_GENERATION: 'video-generation',
  VIDEO_NOTIFICATION: 'video-notification',
  THUMBNAIL_GENERATION: 'thumbnail-generation',
  VIDEO_STORAGE: 'video-storage',
} as const;

// Pagination
export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
} as const;

// Token Expiry (in seconds)
export const TOKEN_EXPIRY = {
  EMAIL_VERIFICATION: 24 * 60 * 60, // 24 hours
  PASSWORD_RESET: 60 * 60, // 1 hour
} as const;

// Redis Key Prefixes
export const REDIS_KEYS = {
  RATE_LIMIT: 'rate_limit:',
  SESSION: 'session:',
  USER_CACHE: 'user:',
  VIDEO_CACHE: 'video:',
} as const;
