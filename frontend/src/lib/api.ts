const API_BASE_URL = '/api';

interface ApiResponse<T> {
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

class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('accessToken');

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const json: ApiResponse<T> = await response.json();

  if (!response.ok || !json.success) {
    throw new ApiError(
      json.error?.message || 'Request failed',
      json.error?.code || 'UNKNOWN_ERROR',
      response.status,
      json.error?.details
    );
  }

  return json.data as T;
}

// Request with meta - for paginated endpoints
async function requestWithMeta<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<{ data: T; meta: ApiResponse<unknown>['meta'] }> {
  const token = localStorage.getItem('accessToken');

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const json: ApiResponse<T> = await response.json();

  if (!response.ok || !json.success) {
    throw new ApiError(
      json.error?.message || 'Request failed',
      json.error?.code || 'UNKNOWN_ERROR',
      response.status,
      json.error?.details
    );
  }

  return { data: json.data as T, meta: json.meta };
}

// Auth API
export interface User {
  id: string;
  email: string;
  name?: string;
  role: string;
  plan: string;
  credits: number;
  isEmailVerified: boolean;
  avatarUrl?: string;
  timezone?: string;
  emailNotifications?: boolean;
  createdAt: string;
  tariffExpiresAt?: string;
}

export interface AuthResponse {
  user: User;
  tokens: {
    accessToken: string;
    refreshToken: string;
  };
}

export const authApi = {
  register: (data: { email: string; password: string; name?: string }) =>
    request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  login: (data: { email: string; password: string }) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  refresh: (refreshToken: string) =>
    request<AuthResponse>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }),

  logout: (refreshToken: string) =>
    request<void>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }),

  verifyEmail: (token: string) =>
    request<void>('/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  forgotPassword: (email: string) =>
    request<void>('/auth/forgot', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, password: string) =>
    request<void>('/auth/reset', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    }),
};

// User API
export interface UserLimits {
  plan: string;
  credits: number;
  maxCredits: number;
  dailyLimit: number;
  usedToday: number;
}

export interface UsageRecord {
  id: string;
  model: string;
  creditsUsed: number;
  createdAt: string;
  tariffExpiresAt?: string;
}

export const userApi = {
  getMe: () => request<User>('/users/me'),

  updateMe: (data: { name?: string; avatarUrl?: string; timezone?: string; emailNotifications?: boolean }) =>
    request<User>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  deleteMe: () =>
    request<void>('/users/me', {
      method: 'DELETE',
    }),

  getLimits: () => request<UserLimits>('/user/limits'),

  getGenerations: async () => {
    return request<any[]>('/users/generations');
  },
  getUsage: async (page = 1, limit = 20) => {
    const response = await requestWithMeta<UsageRecord[]>(
      `/user/usage?page=${page}&limit=${limit}`
    );
    return { items: (response.data as any)?.records || response.data, meta: response.meta };
  },
};

// Video API
export interface VideoTask {
  id: string;
  userId: string;
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';
  prompt: string;
  model: string;
  aspectRatio: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  duration?: number;
  width?: number;
  height?: number;
  fileSize?: number;
  errorMessage?: string;
  createdAt: string;
  tariffExpiresAt?: string;
  completedAt?: string;
}

export interface CreateVideoInput {
  prompt: string;
  model?: 'veo2' | 'veo3' | 'veo3_fast' | 'veo3_1' | 'veo3_1_fast' | 'sora2' | 'sora2-pro' | 'sora-2-pro-storyboard' | 'runway' | 'grok' | 'grok-i2v';
  aspectRatio?: '16:9' | '9:16' | '1:1' | '4:3' | '3:4' | 'auto';
  imageUrls?: string[];
  // Runway-specific options
  duration?: '5' | '10';
  quality?: '720p' | '1080p';
  // Veo 3.1 specific options
  generationType?: 'TEXT_2_VIDEO' | 'IMAGE_2_VIDEO' | 'FIRST_AND_LAST_FRAMES_2_VIDEO' | 'REFERENCE_2_VIDEO';
  enableAudio?: boolean;
  // Sora Storyboard specific options
  storyboardDuration?: '10' | '15' | '25';
  storyboardOrientation?: 'landscape' | 'portrait';
  storyboardDescriptions?: string[];
  // Grok specific options
  grokMode?: 'fun' | 'normal' | 'spicy';
}

export interface KieTaskStatus {
  id: string;
  kieTaskId?: string;
  localStatus: string;
  kieStatus?: 'generating' | 'completed' | 'failed';
  videoUrls?: string[];
  originUrls?: string[];
  resolution?: string;
  createTime?: string;
  completeTime?: string;
  errorCode?: number;
  errorMessage?: string;
  message?: string;
  error?: string;
}

export interface StoreVideoResult {
  id: string;
  storedPath: string;
  downloadUrl: string;
  size?: number;
  alreadyStored: boolean;
}

export interface UploadVideoResult {
  id: string;
  storedPath: string;
  size: number;
  contentType: string;
}

export interface WatermarkRemovalResult {
  videoUrl?: string;
}

export const videoApi = {
  create: (data: CreateVideoInput) =>
    request<VideoTask>('/videos', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getAll: async (page = 1, limit = 20, status?: string) => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (status) params.append('status', status);
    const response = await requestWithMeta<VideoTask[]>(`/videos?${params}`);
    return { items: (response.data as any)?.records || response.data, meta: response.meta };
  },

  getById: (id: string) => request<VideoTask>(`/videos/${id}`),

  getStatus: (id: string) =>
    request<{ status: string; progress?: number }>(`/videos/status/${id}`),

  cancel: (id: string) =>
    request<void>(`/videos/${id}/cancel`, { method: 'POST' }),

  delete: (id: string) =>
    request<void>(`/videos/${id}`, { method: 'DELETE' }),

  getDownloadUrl: (id: string) =>
    request<{ downloadUrl: string; expiresIn: number }>(`/videos/${id}/download`),
    
  // Check KIE AI task status
  getKieStatus: (id: string) =>
    request<KieTaskStatus>(`/videos/${id}/kie-status`),
    
  // Download and store video from KIE AI to local storage/S3
  storeVideo: (id: string) =>
    request<StoreVideoResult>(`/videos/${id}/store`, { method: 'POST' }),
    
  // Upload a video file
  uploadVideo: async (file: File, title?: string, description?: string): Promise<UploadVideoResult> => {
    const token = localStorage.getItem('accessToken');
    
    const formData = new FormData();
    formData.append('file', file);
    if (title) formData.append('title', title);
    if (description) formData.append('description', description);

    const response = await fetch(`${API_BASE_URL}/videos/upload`, {
      method: 'POST',
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: formData,
    });

    const json: ApiResponse<UploadVideoResult> = await response.json();

    if (!response.ok || !json.success) {
      throw new ApiError(
        json.error?.message || 'Upload failed',
        json.error?.code || 'UPLOAD_ERROR',
        response.status,
        json.error?.details
      );
    }

    return json.data as UploadVideoResult;
  },
};

// Watermark API
export const watermarkApi = {
  remove: (videoUrl: string) =>
    request<WatermarkRemovalResult>('/watermark/remove', {
      method: 'POST',
      body: JSON.stringify({ videoUrl }),
    }),
};

// Upscaler API
export interface UpscaleResult {
  taskId?: string;
  videoUrl?: string;
  status?: 'processing' | 'completed' | 'failed';
  error?: string;
}

export const upscalerApi = {
  upscale: (videoUrl: string, upscaleFactor: '1' | '2' | '4' = '2') =>
    request<UpscaleResult>('/upscaler/upscale', {
      method: 'POST',
      body: JSON.stringify({ videoUrl, upscaleFactor }),
    }),
};

// Presets API
export interface Preset {
  id: string;
  userId?: string;
  name: string;
  prompt: string;
  model: string;
  aspectRatio: string;
  isPublic: boolean;
  createdAt: string;
  tariffExpiresAt?: string;
}

export const presetApi = {
  getAll: () => request<Preset[]>('/presets'),

  create: (data: Omit<Preset, 'id' | 'userId' | 'createdAt'>) =>
    request<Preset>('/presets', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: string, data: Partial<Preset>) =>
    request<Preset>(`/presets/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  delete: (id: string) =>
    request<void>(`/presets/${id}`, { method: 'DELETE' }),
};

// Upload API
export interface UploadResult {
  key: string;
  url: string;
  filename: string;
  size: number;
  contentType: string;
}

// Retry helper with exponential backoff
const withRetry = async <T>(
  fn: () => Promise<T>,
  options: { maxRetries?: number; baseDelay?: number; onRetry?: (attempt: number, error: Error) => void } = {}
): Promise<T> => {
  const { maxRetries = 3, baseDelay = 1000, onRetry } = options;
  
  let lastError: Error = new Error('Unknown error');
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      // Don't retry on auth or validation errors
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
        throw error;
      }
      
      if (attempt < maxRetries) {
        const delay = baseDelay * Math.pow(2, attempt - 1); // 1s, 2s, 4s
        console.log(`Upload attempt ${attempt} failed, retrying in ${delay}ms...`, lastError.message);
        onRetry?.(attempt, lastError);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError;
};

export const uploadApi = {
  uploadImage: async (file: File, onRetry?: (attempt: number, error: Error) => void): Promise<UploadResult> => {
    return withRetry(async () => {
      const token = localStorage.getItem('accessToken');
      
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_BASE_URL}/uploads/image`, {
        method: 'POST',
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: formData,
      });

      const json: ApiResponse<UploadResult> = await response.json();

      if (!response.ok || !json.success) {
        throw new ApiError(
          json.error?.message || 'Upload failed',
          json.error?.code || 'UPLOAD_ERROR',
          response.status,
          json.error?.details
        );
      }

      return json.data as UploadResult;
    }, { maxRetries: 3, baseDelay: 1000, onRetry });
  },
  
  uploadVideo: async (file: File, onRetry?: (attempt: number, error: Error) => void): Promise<UploadResult> => {
    return withRetry(async () => {
      const token = localStorage.getItem('accessToken');
      
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_BASE_URL}/uploads/video`, {
        method: 'POST',
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: formData,
      });

      const json: ApiResponse<UploadResult> = await response.json();

      if (!response.ok || !json.success) {
        throw new ApiError(
          json.error?.message || 'Upload failed',
          json.error?.code || 'UPLOAD_ERROR',
          response.status,
          json.error?.details
        );
      }

      return json.data as UploadResult;
    }, { maxRetries: 3, baseDelay: 1000, onRetry });
  },
};

export { ApiError };

// Image API
export const imageApi = {
  list: async (page = 1, limit = 10) => {
    return request<{ items: ImageTask[]; meta: { page: number; limit: number; total: number; totalPages: number } }>(
      `/images?page=${page}&limit=${limit}`
    );
  },

  getStatus: async (id: string) => {
    return request<ImageTask>(`/images/status/${id}`);
  },

  get: async (id: string) => {
    return request<ImageTask>(`/images/${id}`);
  },
};

export interface ImageTask {
  id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  operation: 'text-to-image' | 'image-to-image' | 'upscale' | 'remove-background';
  model: string;
  prompt?: string;
  imageUrls?: string[];
  errorMessage?: string;
  createdAt: string;
  tariffExpiresAt?: string;
  completedAt?: string;
}

// Payment API
export const paymentApi = {
  create: async (amount: number) => {
    return request<{ paymentId: string; confirmationUrl: string }>('/payments/create', {
      method: 'POST',
      body: JSON.stringify({ amount }),
    });
  },
  
  getHistory: async () => {
    return request<{ id: string; amount: number; status: string; description: string; createdAt: string }[]>('/payments/history');
  },
  getStatus: async (paymentId: string) => {
    return request<{ status: string }>(`/payments/status/${paymentId}`);
  },
};

export interface Tariff {
  id: string;
  name: string;
  priceMonth: number;
  priceYear: number;
  tokensMonth: number;
  tokensYear: number;
  tokensYearMonthly: number;
  tokenPrice: string;
  slug: string;
}

export const tariffApi = {
  getAll: async () => {
    return request<Tariff[]>('/tariffs');
  },
};

export const subscriptionApi = {
  purchase: async (tariffId: string, period: 'month' | 'year', promoCode?: string) => {
    return request<{ paymentId: string; confirmationUrl: string }>('/subscriptions/purchase', {
      method: 'POST',
      body: JSON.stringify({ tariffId, period, promoCode }),
    });
  },
};

export const promoApi = {
  validate: async (code: string, tariffId?: string) => {
    return request<{ type: string; value: number; discountType?: string }>('/promo/validate', {
      method: 'POST',
      body: JSON.stringify({ code, tariffId }),
    });
  },
};
