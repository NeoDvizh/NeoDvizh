// Типы для работы с поставщиками
export interface GenerationRequest {
  type: 'video' | 'image' | 'audio';
  modelName?: string;
  prompt: string;
  parameters?: Record<string, any>;
}

export interface GenerationResponse {
  providerId: string;
  modelId: string;
  taskId?: string;
  result?: any;
  cost: number;
  tokensUsed: number;
}

export interface ProviderModel {
  id: string;
  providerId: string;
  modelName: string;
  modelType: string;
  isActive: boolean;
  pricePerToken?: number;
  pricePerRequest?: number;
  maxTokensPerRequest?: number;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ApiProvider {
  id: string;
  name: string;
  displayName: string;
  apiKey: string;
  apiSecretKey?: string;
  baseUrl: string;
  isActive: boolean;
  priority: number;
  rateLimitPerMinute: number;
  rateLimitPerDay: number;
  createdAt: Date;
  updatedAt: Date;
}
