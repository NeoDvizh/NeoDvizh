import { 
  getActiveProviders,
  getActiveModels,
  logGeneration,
  getProviderStats
} from './repository';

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
  cost: string;
  tokensUsed: number;
}

export interface ProviderModel {
  id: string;
  providerId: string;
  modelName: string;
  modelType: string;
  isActive: boolean | null;
  pricePerToken?: string | null;
  pricePerRequest?: string | null;
  maxTokensPerRequest?: number | null;
  description?: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ApiProvider {
  id: string;
  name: string;
  displayName: string;
  apiKey: string;
  apiSecretKey?: string | null;
  baseUrl: string;
  isActive: boolean | null;
  priority: number | null;
  rateLimitPerMinute?: number | null;
  rateLimitPerDay?: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export class ProviderService {
  // Получить лучшего поставщика для генерации
  static async selectBestProvider(request: GenerationRequest): Promise<{
    provider: ApiProvider;
    model: ProviderModel;
  }> {
    const activeProviders = await getActiveProviders();
    const activeModels = await getActiveModels();
    
    if (activeProviders.length === 0) {
      throw new Error('No active providers found');
    }
    
    // Фильтруем модели по типу генерации
    const suitableModels = activeModels.filter(
      (item: any) => 
        item.model.modelType === request.type && 
        item.model.isActive &&
        item.provider.isActive &&
        (request.modelName ? item.model.modelName === request.modelName : true)
    );
    
    if (suitableModels.length === 0) {
      throw new Error(`No active models found for type: ${request.type}${request.modelName ? ` ${request.modelName}` : ''}`);
    }
    
    // Сортируем по приоритету поставщика
    suitableModels.sort((a: any, b: any) => a.provider.priority - b.provider.priority);
    
    return suitableModels[0];
  }
  
  // Генерация через KIE.AI (существующий поставщик)
  static async generateWithKieAi(request: GenerationRequest, apiKey: string, userId: string): Promise<GenerationResponse> {
    // Импортируем существующую функцию KIE.AI
    const { createVideo } = await import('../../features/video/service');
    
    const startTime = Date.now();
    let result: any;
    let tokensUsed = 0;
    let cost = '0.04'; // Примерная стоимость как строка
    
    try {
      if (request.type === 'video') {
        // Используем существующую функцию генерации видео
        result = await createVideo(userId, {
          prompt: request.prompt,
          model: request.modelName || 'kling-v2',
          ...request.parameters,
        });
        tokensUsed = 1000; // Примерное количество токенов
      } else {
        throw new Error(`Unsupported generation type for KIE.AI: ${request.type}`);
      }
      
      return {
        providerId: 'kie_ai',
        modelId: 'kie_ai_video_model',
        taskId: result?.taskId,
        result,
        cost,
        tokensUsed,
      };
    } catch (error) {
      // Логируем неудачную генерацию
      await this.logFailedGeneration({
        providerId: 'kie_ai',
        modelId: 'kie_ai_video_model',
        request,
        error: error instanceof Error ? error.message : String(error),
        tokensUsed,
        cost,
      });
      
      throw error;
    }
  }
  
  // Генерация через WVESpeed.AI (новый поставщик)
  static async generateWithWaveSpeed(request: GenerationRequest, apiKey: string): Promise<GenerationResponse> {
    const startTime = Date.now();
    let result: any;
    let tokensUsed = 0;
    let cost = '0.03'; // Примерная стоимость как строка
    
    try {
      // Реализация для WVESpeed.AI
      // Здесь нужно добавить конкретную логику интеграции
      
      const response = await fetch('https://api.wavespeed.ai/generate', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: request.type,
          model: request.modelName || 'default',
          prompt: request.prompt,
          ...request.parameters,
        }),
      });
      
      if (!response.ok) {
        throw new Error(`WVESpeed API error: ${response.statusText}`);
      }
      
      result = await response.json();
      
      // Извлекаем информацию о стоимости из ответа
      cost = String(result.cost || '0.03');
      tokensUsed = result.tokensUsed || 500;
      
      return {
        providerId: 'wavespeed_ai',
        modelId: result.modelId || 'wavespeed_default',
        taskId: result.taskId,
        result,
        cost,
        tokensUsed,
      };
    } catch (error) {
      await this.logFailedGeneration({
        providerId: 'wavespeed_ai',
        modelId: 'wavespeed_default',
        request,
        error: error instanceof Error ? error.message : String(error),
        tokensUsed,
        cost,
      });
      
      throw error;
    }
  }
  
  // Универсальная генерация через выбранного поставщика
  static async generate(request: GenerationRequest, userId: string): Promise<GenerationResponse> {
    const { provider, model } = await this.selectBestProvider(request);
    
    let response: GenerationResponse;
    
    switch (provider.name) {
      case 'kie_ai':
      case 'kie':
        response = await this.generateWithKieAi(request, provider.apiKey, userId);
        break;
      case 'wavespeed_ai':
        response = await this.generateWithWaveSpeed(request, provider.apiKey);
        break;
      default:
        throw new Error(`Unsupported provider: ${provider.name}`);
    }
    
    // Логируем успешную генерацию
    // TODO: fix UUID
    // await logGeneration({
    //       userId,
    //       providerId: provider.id,
    //       modelId: model.id,
    //       prompt: request.prompt,
    //       generationType: request.type,
    //       tokensUsed: response.tokensUsed,
    //       cost: response.cost,
    //       status: 'completed',
    //       responseData: response.result,
    //     });
    
    return response;
  }
  
  // Логирование неудачной генерации
  private static async logFailedGeneration(data: {
    providerId: string;
    modelId: string;
    request: GenerationRequest;
    error: string;
    tokensUsed: number;
    cost: string;
  }) {
    // Disabled: UUID type mismatch
    return;
  }
  // Получение статистики поставщика
  static async getProviderStatistics(providerId: string) {
    return await getProviderStats(providerId);
  }
  
  // Получение приоритетного поставщика для типа генерации
  static async getBestProviderForType(type: string): Promise<{
    provider: ApiProvider;
    model: ProviderModel;
  } | null> {
    try {
      return await this.selectBestProvider({
        type: type as 'video' | 'image' | 'audio',
        prompt: '',
      });
    } catch {
      return null;
    }
  }
}
