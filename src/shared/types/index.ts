import type { 
  VideoStatus, 
  UserRole, 
  UserPlan, 
  AspectRatio, 
  KieAiModel,
  SunoModel,
  SunoStatus,
  RunwayQuality,
  RunwayDuration,
  RunwayStatus,
  GenerationType,
} from '../config/constants';

// Import Veo 3.1 generation type from client
export type { Veo31GenerationType } from '../../features/kie-ai/client';

// Re-export types from constants
export type { 
  VideoStatus, 
  UserRole, 
  UserPlan, 
  AspectRatio, 
  KieAiModel,
  SunoModel,
  SunoStatus,
  RunwayQuality,
  RunwayDuration,
  RunwayStatus,
  GenerationType,
};

// API Response Types
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

// Pagination
export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// User Types
export interface UserPayload {
  id: string;
  email: string;
  role: UserRole;
}

export interface JwtPayload extends UserPayload {
  type: 'access' | 'refresh';
  iat: number;
  exp: number;
}

// KIE AI Types
export interface KieAiTaskRequest {
  model: KieAiModel;
  callBackUrl: string;
  input: {
    prompt: string;
    aspect_ratio: AspectRatio;
    n_frames: string;
    remove_watermark: boolean;
    image_url?: string;
  };
}

export interface KieAiTaskResponse {
  taskId: string;
  status: string;
  message?: string;
}

export interface KieAiWebhookPayload {
  taskId: string;
  status: 'completed' | 'failed' | 'processing';
  result?: {
    video_url: string;
    thumbnail_url?: string;
    duration?: number;
    width?: number;
    height?: number;
  };
  error?: {
    code: string;
    message: string;
  };
}

// Video Types
export interface VideoCreateInput {
  prompt: string;
  model?: KieAiModel;
  aspectRatio?: AspectRatio;
  nFrames?: string;
  removeWatermark?: boolean;
  imageUrl?: string;
}

export interface VideoTaskResult {
  videoUrl: string;
  thumbnailUrl?: string;
  duration?: number;
  width?: number;
  height?: number;
  fileSize?: number;
}

// Auth Types
export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  name?: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

// User Settings
export interface UserSettings {
  emailNotifications: boolean;
  avatarUrl?: string;
  timezone: string;
}

// Analytics Types
export interface VideoAnalytics {
  totalGenerations: number;
  completedGenerations: number;
  failedGenerations: number;
  averageProcessingTime: number;
  modelBreakdown: Record<string, number>;
}

export interface SystemAnalytics {
  queueDepth: number;
  activeWorkers: number;
  errorRate: number;
  averageWaitTime: number;
}

// Suno (Music) Types
export interface SunoGenerateInput {
  prompt: string;
  customMode?: boolean;
  instrumental?: boolean;
  model?: SunoModel;
  style?: string;
  title?: string;
  negativeTags?: string;
  callBackUrl?: string;
}

export interface SunoTrack {
  id: string;
  audioUrl: string;
  streamAudioUrl?: string;
  imageUrl?: string;
  prompt: string;
  title: string;
  tags: string;
  duration: number;
  createTime: string;
}

export interface SunoTaskResult {
  taskId: string;
  status: SunoStatus;
  errorMessage?: string;
  sunoData?: SunoTrack[];
}

// Runway Types
export interface RunwayGenerateInput {
  prompt: string;
  duration: RunwayDuration;
  quality: RunwayQuality;
  aspectRatio: AspectRatio;
  imageUrl?: string;
  waterMark?: string;
  callBackUrl?: string;
}

export interface RunwayExtendInput {
  taskId: string;
  prompt: string;
  quality?: RunwayQuality;
}

export interface RunwayVideoInfo {
  videoId: string;
  videoUrl: string;
  imageUrl: string;
}

export interface RunwayTaskResult {
  taskId: string;
  state: RunwayStatus;
  generateTime?: string;
  videoInfo?: RunwayVideoInfo;
  failMsg?: string;
  expireFlag: 0 | 1;
}
