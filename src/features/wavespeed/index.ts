/**
 * WaveSpeed AI API Client
 * Documentation: https://wavespeed.ai/docs/docs-api
 */

const WAVESPEED_API_BASE = 'https://api.wavespeed.ai/api/v3';

// Types
export type WaveSpeedImageModel =
  | 'alibaba/wan-2.5/text-to-image'
  | 'openai/gpt-image-1'
  | 'openai/gpt-image-1-high-fidelity'
  | 'stability-ai/stable-diffusion-3.5-large';

export type WaveSpeedVideoModel =
  | 'openai/sora-2/text-to-video'
  | 'openai/sora-2/image-to-video'
  | 'alibaba/wan-2.6/text-to-video'
  | 'alibaba/wan-2.6/image-to-video';

export interface WaveSpeedTaskResponse {
  code: number;
  message: string;
  data: {
    id: string;
    model: string;
    outputs: string[];
    urls: { get: string };
    status: 'created' | 'processing' | 'completed' | 'failed';
    created_at: string;
    error: string;
    timings?: { inference: number };
  };
}

export interface WaveSpeedTaskResult {
  status: 'processing' | 'completed' | 'failed';
  outputs?: string[];
  error?: string;
}

function getApiKey(): string {
  const apiKey = process.env.WAVESPEED_AI_API_KEY;
  if (!apiKey) throw new Error('WAVESPEED_AI_API_KEY environment variable is not set');
  return apiKey;
}

async function makeRequest<T>(endpoint: string, body: Record<string, any>): Promise<T> {
  const response = await fetch(`${WAVESPEED_API_BASE}${endpoint}`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${getApiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`WaveSpeed API error: ${response.status} - ${errorText}`);
  }
  return response.json();
}

async function getTaskResult(taskId: string): Promise<WaveSpeedTaskResponse> {
  const response = await fetch(`${WAVESPEED_API_BASE}/predictions/${taskId}/result`, {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${getApiKey()}` },
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`WaveSpeed API error: ${response.status} - ${errorText}`);
  }
  return response.json();
}

// Text-to-Image
export interface TextToImageOptions {
  prompt: string;
  model?: WaveSpeedImageModel;
  size?: string;
  negativePrompt?: string;
  seed?: number;
}

export async function createTextToImageTask(options: TextToImageOptions): Promise<WaveSpeedTaskResponse> {
  const model = options.model || 'alibaba/wan-2.5/text-to-image';
  const endpoint = `/${model.replace(/\//g, '/')}`;
  
  const body: Record<string, any> = {
    prompt: options.prompt,
    size: options.size || '1024*1024',
  };
  if (options.negativePrompt) body.negative_prompt = options.negativePrompt;
  if (options.seed !== undefined && options.seed !== -1) body.seed = options.seed;

  return makeRequest<WaveSpeedTaskResponse>(endpoint, body);
}

// Image-to-Image
export interface ImageToImageOptions {
  prompt: string;
  imageUrl: string;
  model?: string;
  size?: string;
}

export async function createImageToImageTask(options: ImageToImageOptions): Promise<WaveSpeedTaskResponse> {
  const model = options.model || 'alibaba/wan-2.5/image-edit';
  const endpoint = `/${model}`;
  
  return makeRequest<WaveSpeedTaskResponse>(endpoint, {
    prompt: options.prompt,
    image_url: options.imageUrl,
    size: options.size || '1024*1024',
  });
}

// Text-to-Video
export interface TextToVideoOptions {
  prompt: string;
  model?: WaveSpeedVideoModel;
  size?: string;
  duration?: number;
}

export async function createTextToVideoTask(options: TextToVideoOptions): Promise<WaveSpeedTaskResponse> {
  const model = options.model || 'openai/sora-2/text-to-video';
  const endpoint = `/${model}`;
  
  return makeRequest<WaveSpeedTaskResponse>(endpoint, {
    prompt: options.prompt,
    size: options.size || '1280*720',
    duration: options.duration || 4,
  });
}

// Image-to-Video
export interface ImageToVideoOptions {
  prompt: string;
  imageUrl: string;
  model?: WaveSpeedVideoModel;
  size?: string;
  duration?: number;
}

export async function createImageToVideoTask(options: ImageToVideoOptions): Promise<WaveSpeedTaskResponse> {
  const model = options.model || 'openai/sora-2/image-to-video';
  const endpoint = `/${model}`;
  
  return makeRequest<WaveSpeedTaskResponse>(endpoint, {
    prompt: options.prompt,
    image_url: options.imageUrl,
    size: options.size || '1280*720',
    duration: options.duration || 4,
  });
}

// Get task status
export async function getTaskStatus(taskId: string): Promise<WaveSpeedTaskResult> {
  const response = await getTaskResult(taskId);
  
  if (response.code !== 200) {
    return { status: 'failed', error: response.message };
  }

  const { data } = response;
  
  if (data.status === 'completed') {
    return { status: 'completed', outputs: data.outputs };
  }
  
  if (data.status === 'failed') {
    return { status: 'failed', error: data.error || 'Task failed' };
  }
  
  return { status: 'processing' };
}

// Wait for completion
export async function waitForTaskCompletion(
  taskId: string,
  options: { pollingInterval?: number; timeout?: number } = {}
): Promise<WaveSpeedTaskResult> {
  const pollingInterval = options.pollingInterval || 5000;
  const timeout = options.timeout || 300000;
  const startTime = Date.now();

  while (true) {
    const result = await getTaskStatus(taskId);
    if (result.status === 'completed' || result.status === 'failed') return result;
    if (Date.now() - startTime > timeout) return { status: 'failed', error: 'Task timeout' };
    await new Promise(resolve => setTimeout(resolve, pollingInterval));
  }
}
