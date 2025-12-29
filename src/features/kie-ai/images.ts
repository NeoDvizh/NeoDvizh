/**
 * KIE AI Image Generation Module - Extended
 */

const KIE_API_BASE = 'https://api.kie.ai/api/v1';
const JOBS_ENDPOINT = `${KIE_API_BASE}/jobs`;

// Types - All supported models
export type ImageModel =
  | 'bytedance/seedream' | 'bytedance/seedream-v4-text-to-image'
  | 'bytedance/seedream-v4-edit' | 'seedream/4.5-text-to-image'
  | 'seedream/4.5-edit'
  | 'flux-2/pro-text-to-image' | 'flux-2/pro-image-to-image'
  | 'flux-2/flex-text-to-image' | 'flux-2/flex-image-to-image'
  | 'flux-kontext' | 'flux-kontext-pro' | 'flux-kontext-max'
  | 'google/imagen4' | 'google/imagen4-ultra' | 'google/imagen4-fast'
  | 'grok-imagine/text-to-image' | 'grok-imagine/upscale'
  | 'qwen/text-to-image' | 'qwen/image-to-image' | 'qwen/image-edit'
  | 'google/nano-banana' | 'google/nano-banana-edit' | 'nano-banana-pro'
  | 'topaz/image-upscale' | 'recraft/crisp-upscale' | 'recraft/remove-background';

export type AspectRatio = '1:1' | '4:3' | '3:4' | '16:9' | '9:16' | '3:2' | '2:3' | '21:9' | '5:4' | '4:5' | 'auto';
export type SeedreamImageSize = 'square' | 'square_hd' | 'portrait_4_3' | 'portrait_3_2' | 'portrait_16_9' | 'landscape_4_3' | 'landscape_3_2' | 'landscape_16_9' | 'landscape_21_9';
export type ImageResolution = '1K' | '2K' | '4K';
export type UpscaleFactor = '1' | '2' | '4' | '8';
export type QwenImageSize = 'square' | 'square_hd' | 'portrait_4_3' | 'portrait_16_9' | 'landscape_4_3' | 'landscape_16_9';
export type SeedreamQuality = 'basic' | 'high';
export type Acceleration = 'none' | 'regular' | 'high';
export type OutputFormat = 'png' | 'jpeg' | 'jpg';

export interface ImageTaskResponse {
  code: number;
  msg: string;
  data: { taskId: string };
}

export interface ImageTaskStatusResponse {
  code: number;
  msg: string;
  data: {
    taskId: string;
    model: string;
    state: string;
    param?: string;
    resultJson?: string;
    failCode?: string | null;
    failMsg?: string | null;
    costTime?: number;
    completeTime?: number;
    createTime?: number;
  };
}

export interface TextToImageOptions {
  prompt: string;
  model?: ImageModel;
  aspectRatio?: AspectRatio;
  imageSize?: SeedreamImageSize;
  resolution?: ImageResolution;
  numImages?: number;
  negativePrompt?: string;
  seed?: number;
  guidanceScale?: number;
  quality?: SeedreamQuality;
  maxImages?: number;
  outputFormat?: OutputFormat;
  numInferenceSteps?: number;
  acceleration?: Acceleration;
  enableTranslation?: boolean;
  promptUpsampling?: boolean;
  safetyTolerance?: number;
  callbackUrl?: string;
}

export interface ImageToImageOptions {
  prompt: string;
  imageUrls: string[];
  model?: ImageModel;
  aspectRatio?: AspectRatio;
  imageSize?: SeedreamImageSize;
  resolution?: ImageResolution;
  maxImages?: number;
  seed?: number;
  negativePrompt?: string;
  guidanceScale?: number;
  quality?: SeedreamQuality;
  outputFormat?: OutputFormat;
  strength?: number;
  numInferenceSteps?: number;
  acceleration?: Acceleration;
  enableTranslation?: boolean;
  promptUpsampling?: boolean;
  safetyTolerance?: number;
  callbackUrl?: string;
}

export interface UpscaleOptions {
  imageUrl: string;
  model?: 'topaz/image-upscale' | 'recraft/crisp-upscale' | 'grok-imagine/upscale';
  upscaleFactor?: UpscaleFactor;
  taskId?: string;
  callbackUrl?: string;
}

export interface RemoveBackgroundOptions {
  imageUrl: string;
  callbackUrl?: string;
}

export interface ImageTaskResult {
  status: 'generating' | 'completed' | 'failed';
  imageUrls?: string[];
  error?: string;
}

function getApiKey(): string {
  const apiKey = process.env.KIE_AI_API_KEY;
  if (!apiKey) throw new Error('KIE_AI_API_KEY environment variable is not set');
  return apiKey;
}

async function makeRequest<T>(endpoint: string, body: Record<string, any>): Promise<T> {
  console.log("KIE API Request:", endpoint, JSON.stringify(body, null, 2));
  const response = await fetch(`${JOBS_ENDPOINT}${endpoint}`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${getApiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`KIE API error: ${response.status} - ${errorText}`);
  }
  return response.json();
}

async function makeFluxKontextRequest<T>(body: Record<string, any>): Promise<T> {
  const response = await fetch(`${KIE_API_BASE}/flux/kontext/generate`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${getApiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`KIE Flux API error: ${response.status} - ${errorText}`);
  }
  return response.json();
}

async function getTaskStatusFromApi(taskId: string): Promise<ImageTaskStatusResponse> {
  const response = await fetch(`${JOBS_ENDPOINT}/recordInfo?taskId=${taskId}`, {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${getApiKey()}` },
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`KIE API error: ${response.status} - ${errorText}`);
  }
  return response.json();
}

export async function createTextToImageTask(options: TextToImageOptions): Promise<ImageTaskResponse> {
  // Model name mapping from frontend to provider
  const modelMapping: Record<string, string> = {
    "flux1-pro": "flux/pro",
    "flux1-max": "flux/pro",
    "seedream-v3": "bytedance/seedream",
    "seedream-v4-1k": "bytedance/seedream-v4-text-to-image",
    "seedream-v4-2k": "bytedance/seedream-v4-text-to-image",
    "seedream-v4-4k": "bytedance/seedream-v4-text-to-image",
    "seedream-v4.5": "seedream/4.5-text-to-image",
    "flux2-pro-1k": "flux-2/pro-text-to-image",
    "flux2-pro-2k": "flux-2/pro-text-to-image",
    "flux2-flex-1k": "flux-2/flex-text-to-image",
    "flux2-flex-2k": "flux-2/flex-text-to-image",
    "imagen4-fast": "google/imagen4-fast",
    "nano-banana": "google/nano-banana",
    "nano-banana-pro-1k": "nano-banana-pro",
    "nano-banana-pro-2k": "nano-banana-pro",
    "nano-banana-pro-4k": "nano-banana-pro",
    "qwen-image": "qwen/text-to-image",
  };
  const mappedModel = modelMapping[options.model || ""] || options.model;
  const model = mappedModel || 'bytedance/seedream-v4-text-to-image';
  let input: Record<string, any> = { prompt: options.prompt };

  switch (model) {
    case 'bytedance/seedream':
      input = {
        prompt: options.prompt,
        image_size: options.imageSize || 'square_hd',
        ...(options.guidanceScale && { guidance_scale: options.guidanceScale }),
        ...(options.seed && { seed: options.seed }),
      };
      break;
    case 'bytedance/seedream-v4-text-to-image':
      input = {
        prompt: options.prompt,
        image_size: options.imageSize || 'square_hd',
        image_resolution: options.resolution || '1K',
        max_images: options.maxImages || options.numImages || 1,
        ...(options.seed && { seed: options.seed }),
      };
      break;
    case 'seedream/4.5-text-to-image':
      input = {
        prompt: options.prompt,
        aspect_ratio: options.aspectRatio || '1:1',
        quality: options.quality?.toLowerCase() === 'high' ? 'high' : 'basic',
      };
      break;
    case 'flux/pro':
      input = {
        prompt: options.prompt,
        aspect_ratio: options.aspectRatio || '1:1',
        ...(options.seed && { seed: options.seed }),
      };
      break;
    case 'flux-2/pro-text-to-image':
    case 'flux-2/flex-text-to-image':
      input = {
        prompt: options.prompt,
        aspect_ratio: options.aspectRatio || '1:1',
        resolution: options.resolution || '1K',
      };
      break;
    case 'flux-kontext':
    case 'flux-kontext-pro':
    case 'flux-kontext-max':
      input = {
        prompt: options.prompt,
        aspect_ratio: options.aspectRatio || '1:1',
        outputFormat: options.outputFormat || 'png',
        ...(options.enableTranslation && { enableTranslation: options.enableTranslation }),
        ...(options.promptUpsampling && { promptUpsampling: options.promptUpsampling }),
        ...(options.safetyTolerance && { safetyTolerance: options.safetyTolerance }),
      };
      break;
    case 'google/imagen4':
    case 'google/imagen4-ultra':
    case 'google/imagen4-fast':
      input = {
        prompt: options.prompt,
        aspect_ratio: options.aspectRatio || '1:1',
        num_images: String(options.numImages || 1),
        ...(options.negativePrompt && { negative_prompt: options.negativePrompt }),
        ...(options.seed && { seed: String(options.seed) }),
      };
      break;
    case 'grok-imagine/text-to-image':
      input = { prompt: options.prompt, aspect_ratio: options.aspectRatio || '1:1' };
      break;
    case 'qwen/text-to-image':
      input = {
        prompt: options.prompt,
        image_size: options.imageSize || 'square_hd',
        num_inference_steps: options.numInferenceSteps || 30,
        guidance_scale: options.guidanceScale || 2.5,
        output_format: (options.outputFormat || 'png').toLowerCase(),
        acceleration: (options.acceleration || 'none').toLowerCase(),
        ...(options.negativePrompt && { negative_prompt: options.negativePrompt }),
        ...(options.seed && { seed: options.seed }),
      };
      break;
    case 'google/nano-banana':
      input = {
        prompt: options.prompt,
        output_format: (options.outputFormat || 'png').toLowerCase(),
        aspect_ratio: options.aspectRatio || '1:1',
      };
      break;
    case 'nano-banana-pro':
      input = {
        prompt: options.prompt,
        aspect_ratio: options.aspectRatio || '1:1',
        resolution: options.resolution || '1K',
        output_format: (options.outputFormat || 'png').toLowerCase(),
      };
      break;
  }

  // Flux Kontext uses different endpoint
  if (model.startsWith("flux-kontext")) {
    const fluxBody = {
      prompt: options.prompt,
      aspectRatio: options.aspectRatio || "16:9",
      model: model,
      outputFormat: options.outputFormat || "jpeg",
      ...(options.enableTranslation && { enableTranslation: options.enableTranslation }),
      ...(options.promptUpsampling && { promptUpsampling: options.promptUpsampling }),
      ...(options.safetyTolerance && { safetyTolerance: options.safetyTolerance }),
      ...(options.callbackUrl && { callBackUrl: options.callbackUrl }),
    };
    return makeFluxKontextRequest<ImageTaskResponse>(fluxBody);
  }

  const body: Record<string, any> = { model, input };
  if (options.callbackUrl) body.callBackUrl = options.callbackUrl;
  return makeRequest<ImageTaskResponse>("/createTask", body);
}

export async function createImageToImageTask(options: ImageToImageOptions): Promise<ImageTaskResponse> {
  // Model name mapping from frontend to provider
  const modelMapping: Record<string, string> = {
    "flux2-pro-1k": "flux-2/pro-image-to-image",
    "flux2-pro-2k": "flux-2/pro-image-to-image",
    "flux2-flex-1k": "flux-2/flex-image-to-image",
    "flux2-flex-2k": "flux-2/flex-image-to-image",
    "seedream-v4-1k": "bytedance/seedream-v4-edit",
    "seedream-v4-2k": "bytedance/seedream-v4-edit",
    "seedream-v4-4k": "bytedance/seedream-v4-edit",
    "seedream-v4.5": "seedream/4.5-edit",
    "qwen-image": "qwen/image-to-image",
    "nano-banana": "google/nano-banana",
    "nano-banana-pro-1k": "nano-banana-pro",
    "nano-banana-pro-2k": "nano-banana-pro",
    "nano-banana-pro-4k": "nano-banana-pro",
  };
  const mappedModel = modelMapping[options.model || ""] || options.model;
  const model = mappedModel || 'flux-2/pro-image-to-image';
  let input: Record<string, any>;

  switch (model) {
    case 'flux-2/pro-image-to-image':
    case 'flux-2/flex-image-to-image':
      input = {
        prompt: options.prompt,
        input_urls: options.imageUrls,
        aspect_ratio: options.aspectRatio || '1:1',
        resolution: options.resolution || '1K',
      };
      break;
    case 'flux-kontext':
    case 'flux-kontext-pro':
    case 'flux-kontext-max':
      input = {
        prompt: options.prompt,
        inputImage: options.imageUrls[0],
        aspect_ratio: options.aspectRatio || '1:1',
        outputFormat: options.outputFormat || 'png',
        ...(options.enableTranslation && { enableTranslation: options.enableTranslation }),
        ...(options.promptUpsampling && { promptUpsampling: options.promptUpsampling }),
        ...(options.safetyTolerance && { safetyTolerance: options.safetyTolerance }),
      };
      break;
    case 'bytedance/seedream-v4-edit':
      input = {
        prompt: options.prompt,
        image_urls: options.imageUrls,
        image_size: options.imageSize || 'square_hd',
        image_resolution: options.resolution || '1K',
        max_images: options.maxImages || 1,
        ...(options.seed && { seed: options.seed }),
      };
      break;
    case 'seedream/4.5-edit':
      input = {
        prompt: options.prompt,
        image_urls: options.imageUrls,
        aspect_ratio: options.aspectRatio || '1:1',
        quality: options.quality?.toLowerCase() === 'high' ? 'high' : 'basic',
      };
      break;
    case 'qwen/image-to-image':
      input = {
        prompt: options.prompt,
        image_url: options.imageUrls[0],
        strength: options.strength || 0.8,
        output_format: (options.outputFormat || 'png').toLowerCase(),
        acceleration: (options.acceleration || 'none').toLowerCase(),
        num_inference_steps: options.numInferenceSteps || 30,
        guidance_scale: options.guidanceScale || 2.5,
        ...(options.negativePrompt && { negative_prompt: options.negativePrompt }),
        ...(options.seed && { seed: options.seed }),
      };
      break;
    case 'qwen/image-edit':
      input = {
        prompt: options.prompt,
        image_url: options.imageUrls[0],
        acceleration: (options.acceleration || 'none').toLowerCase(),
        image_size: options.imageSize || 'landscape_4_3',
        num_inference_steps: options.numInferenceSteps || 25,
        guidance_scale: options.guidanceScale || 4,
        output_format: (options.outputFormat || 'png').toLowerCase(),
        ...(options.negativePrompt && { negative_prompt: options.negativePrompt }),
        ...(options.seed && { seed: options.seed }),
      };
      break;
    case 'google/nano-banana-edit':
      input = {
        prompt: options.prompt,
        image_urls: options.imageUrls,
        output_format: (options.outputFormat || 'png').toLowerCase(),
        image_size: options.imageSize || 'square_hd',
      };
      break;
    case 'nano-banana-pro':
      input = {
        prompt: options.prompt,
        image_input: options.imageUrls,
        aspect_ratio: options.aspectRatio || '1:1',
        resolution: options.resolution || '1K',
        output_format: (options.outputFormat || 'png').toLowerCase(),
      };
      break;
    default:
      throw new Error(`Unsupported model: ${model}`);
  }

  const body: Record<string, any> = { model, input };
  if (options.callbackUrl) body.callBackUrl = options.callbackUrl;
  return makeRequest<ImageTaskResponse>('/createTask', body);
}

export async function createUpscaleTask(options: UpscaleOptions): Promise<ImageTaskResponse> {
  const model = options.model || 'topaz/image-upscale';
  let input: Record<string, any>;

  switch (model) {
    case 'topaz/image-upscale':
      input = { image_url: options.imageUrl, upscale_factor: options.upscaleFactor || '2' };
      break;
    case 'grok-imagine/upscale':
      input = { task_id: options.taskId };
      break;
    default:
      input = { image: options.imageUrl };
  }

  const body: Record<string, any> = { model, input };
  if (options.callbackUrl) body.callBackUrl = options.callbackUrl;
  return makeRequest<ImageTaskResponse>('/createTask', body);
}

export async function createRemoveBackgroundTask(options: RemoveBackgroundOptions): Promise<ImageTaskResponse> {
  const body: Record<string, any> = {
    model: 'recraft/remove-background',
    input: { image: options.imageUrl },
  };
  if (options.callbackUrl) body.callBackUrl = options.callbackUrl;
  return makeRequest<ImageTaskResponse>('/createTask', body);
}

export async function getImageTaskStatus(taskId: string): Promise<ImageTaskResult> {
  const response = await getTaskStatusFromApi(taskId);
  if (response.code !== 200) return { status: 'failed', error: response.msg };

  const { data } = response;
  const state = data.state?.toLowerCase();

  if (state === 'success' || state === 'completed') {
    const imageUrls: string[] = [];
    if (data.resultJson) {
      try {
        const result = JSON.parse(data.resultJson);
        if (result.resultUrls) imageUrls.push(...result.resultUrls);
      } catch {}
    }
    return { status: 'completed', imageUrls };
  }

  if (state === 'fail' || state === 'failed' || state === 'error') {
    return { status: 'failed', error: data.failMsg || 'Image generation failed' };
  }

  return { status: 'generating' };
}

export async function waitForImageTaskCompletion(
  taskId: string,
  options: { pollingInterval?: number; timeout?: number } = {}
): Promise<ImageTaskResult> {
  const pollingInterval = options.pollingInterval || 5000;
  const timeout = options.timeout || 300000;
  const startTime = Date.now();

  while (true) {
    const result = await getImageTaskStatus(taskId);
    if (result.status === 'completed' || result.status === 'failed') return result;
    if (Date.now() - startTime > timeout) return { status: 'failed', error: 'Task timeout' };
    await new Promise(resolve => setTimeout(resolve, pollingInterval));
  }
}
