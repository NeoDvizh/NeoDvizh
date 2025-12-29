export interface ModelParam {
  name: string;
  type: 'select' | 'number' | 'text' | 'boolean';
  label: string;
  options?: { value: string; label: string; disabledDuration?: string }[];
  default?: string | number | boolean;
  min?: number;
  max?: number;
  step?: number;
}

export interface ModelConfig {
  versionModel: string;
  marketModel: string;
  modelType: 'image' | 'video';
  generationTypes: string[];
  modelNames: { resolution?: string; mode?: string; quality?: string; duration?: string; name: string }[];
  params: ModelParam[];
  requiresImage: boolean;
}

// Общие параметры видео
const commonVideoParams: ModelParam[] = [
  { name: 'aspectRatio', type: 'select', label: 'Соотношение сторон',
    options: [{ value: '16:9', label: '▬ 16:9' }, { value: '9:16', label: '▮ 9:16' }, { value: '1:1', label: '■ 1:1' }], default: '16:9' },
  { name: 'duration', type: 'select', label: 'Длительность',
    options: [{ value: '5', label: '5 сек' }, { value: '10', label: '10 сек' }], default: '5' },
];

export const modelConfigs: ModelConfig[] = [
  // ========== FLUX 2 ==========
  { versionModel: 'Flux 2', marketModel: 'Black Forest Labs', modelType: 'image',
    generationTypes: ['text-to-image', 'image-to-image'],
    modelNames: [
      { mode: 'Pro', resolution: '1K', name: 'flux2-pro-1k' }, { mode: 'Pro', resolution: '2K', name: 'flux2-pro-2k' },
      { mode: 'Flex', resolution: '1K', name: 'flux2-flex-1k' }, { mode: 'Flex', resolution: '2K', name: 'flux2-flex-2k' }
    ],
    params: [
      { name: 'mode', type: 'select', label: 'Режим', options: [{ value: 'Pro', label: 'Pro' }, { value: 'Flex', label: 'Flex (2 изображения)' }], default: 'Pro' },
      { name: 'aspectRatio', type: 'select', label: 'Соотношение сторон', options: [
        { value: '1:1', label: '■ 1:1' }, { value: '16:9', label: '▬ 16:9' }, { value: '9:16', label: '▮ 9:16' },
        { value: '4:3', label: '▭ 4:3' }, { value: '3:4', label: '▯ 3:4' }, { value: '3:2', label: '▬ 3:2' }, { value: '2:3', label: '▮ 2:3' }
      ], default: '1:1' },
      { name: 'resolution', type: 'select', label: 'Разрешение', options: [{ value: '1K', label: '1K' }, { value: '2K', label: '2K' }], default: '1K' },
      { name: 'seed', type: 'number', label: 'Seed', min: 0, max: 999999999 },
      { name: 'mode', type: 'select', label: 'Режим', options: [
        { value: 'standard', label: 'Standard' }, { value: 'fast', label: 'Fast' }, { value: 'ultra', label: 'Ultra' }
      ], default: 'standard' },
      { name: 'guidance_scale', type: 'number', label: 'Guidance Scale', min: 1.5, max: 5.0, step: 0.1, default: 3.5 },
      { name: 'output_format', type: 'select', label: 'Формат', options: [
        { value: 'jpg', label: 'JPG' }, { value: 'png', label: 'PNG' }, { value: 'webp', label: 'WebP' }
      ], default: 'jpg' },
    ], requiresImage: false },

  // ========== SEEDREAM V3 ==========
  { versionModel: 'v4', marketModel: 'Seedream', modelType: 'image',
    generationTypes: ['text-to-image', 'image-to-image'],
    modelNames: [{ resolution: '1K', name: 'seedream-v4-1k' }, { resolution: '2K', name: 'seedream-v4-2k' }, { resolution: '4K', name: 'seedream-v4-4k' }],
    params: [
      { name: 'aspectRatio', type: 'select', label: 'Соотношение сторон', options: [
        { value: '1:1', label: '■ 1:1' }, { value: '16:9', label: '▬ 16:9' }, { value: '9:16', label: '▮ 9:16' },
        { value: '4:3', label: '▭ 4:3' }, { value: '3:4', label: '▯ 3:4' }, { value: '3:2', label: '▬ 3:2' }, { value: '2:3', label: '▮ 2:3' }
      ], default: '1:1' },
      { name: 'resolution', type: 'select', label: 'Разрешение', options: [
        { value: '1K', label: '1K' }, { value: '2K', label: '2K' }, { value: '4K', label: '4K' }
      ], default: '1K' },
      { name: 'max_images', type: 'number', label: 'Количество', min: 1, max: 6, default: 1 },
      { name: 'seed', type: 'number', label: 'Seed', min: 0, max: 999999999 },
      { name: 'mode', type: 'select', label: 'Режим', options: [
        { value: 'standard', label: 'Standard' }, { value: 'fast', label: 'Fast' }, { value: 'ultra', label: 'Ultra' }
      ], default: 'standard' },
    ], requiresImage: false },

  // ========== SEEDREAM V4.5 ==========
  { versionModel: 'V4.5', marketModel: 'Seedream', modelType: 'image',
    generationTypes: ['text-to-image', 'image-to-image'],
    modelNames: [{ name: 'seedream-v4.5' }],
    params: [
      { name: 'aspectRatio', type: 'select', label: 'Соотношение сторон', options: [
        { value: '1:1', label: '■ 1:1' }, { value: '16:9', label: '▬ 16:9' }, { value: '9:16', label: '▮ 9:16' },
        { value: '4:3', label: '▭ 4:3' }, { value: '3:4', label: '▯ 3:4' }, { value: '3:2', label: '▬ 3:2' }, { value: '2:3', label: '▮ 2:3' }
      ], default: '1:1' },
      { name: 'quality', type: 'select', label: 'Качество', options: [
        { value: 'Basic', label: 'Basic (2K)' }, { value: 'High', label: 'High (4K)' }
      ], default: 'Basic' },
      { name: 'seed', type: 'number', label: 'Seed', min: 0, max: 999999999 },
    ], requiresImage: false },

  // ========== IMAGEN 4 ==========
  { versionModel: 'Image 4', marketModel: 'Google', modelType: 'image',
    generationTypes: ['text-to-image'],
    modelNames: [{ name: 'imagen4-fast' }, { name: 'imagen4-standard' }, { name: 'imagen4-ultra' }],
    params: [
      { name: 'aspectRatio', type: 'select', label: 'Соотношение сторон', options: [
        { value: '1:1', label: '■ 1:1' }, { value: '16:9', label: '▬ 16:9' }, { value: '9:16', label: '▮ 9:16' },
        { value: '4:3', label: '▭ 4:3' }, { value: '3:4', label: '▯ 3:4' }
      ], default: '1:1' },
      { name: 'imageSize', type: 'select', label: 'Разрешение', options: [{ value: '1K', label: '1K' }, { value: '2K', label: '2K' }], default: '1K' },
      { name: 'numberOfImages', type: 'number', label: 'Количество', min: 1, max: 4, default: 1 },
      { name: 'seed', type: 'number', label: 'Seed', min: 0, max: 999999999 },
      { name: 'mode', type: 'select', label: 'Режим', options: [
        { value: 'standard', label: 'Standard' }, { value: 'fast', label: 'Fast' }, { value: 'ultra', label: 'Ultra' }
      ], default: 'standard' },
    ], requiresImage: false },

  // ========== GEMINI 2.5 FLASH (NANO BANANA) ==========
  { versionModel: 'Nano Banana', marketModel: 'Google', modelType: 'image',
    generationTypes: ['text-to-image', 'image-to-image'],
    modelNames: [{ name: 'nano-banana' }],
    params: [
      { name: 'image_size', type: 'select', label: 'Соотношение сторон', options: [
        { value: '1:1', label: '■ 1:1' }, { value: '16:9', label: '▬ 16:9' }, { value: '9:16', label: '▮ 9:16' },
        { value: '4:3', label: '▭ 4:3' }, { value: '3:4', label: '▯ 3:4' }, { value: '3:2', label: '▬ 3:2' }, { value: '2:3', label: '▮ 2:3' },
        { value: '5:4', label: '▭ 5:4' }, { value: '4:5', label: '▯ 4:5' }, { value: '21:9', label: '▬ 21:9' }
      ], default: '1:1' },
      { name: 'output_format', type: 'select', label: 'Формат', options: [{ value: 'PNG', label: 'PNG' }, { value: 'JPEG', label: 'JPEG' }], default: 'PNG' },
    ], requiresImage: false },

  // ========== GEMINI 3.0 PRO (NANO BANANA PRO) ==========
  { versionModel: 'Nano Banana Pro', marketModel: 'Google', modelType: 'image',
    generationTypes: ['text-to-image', 'image-to-image'],
    modelNames: [{ resolution: '1K', name: 'nano-banana-pro-1k' }, { resolution: '2K', name: 'nano-banana-pro-2k' }, { resolution: '4K', name: 'nano-banana-pro-4k' }],
    params: [
      { name: 'aspectRatio', type: 'select', label: 'Соотношение сторон', options: [
        { value: '1:1', label: '■ 1:1' }, { value: '16:9', label: '▬ 16:9' }, { value: '9:16', label: '▮ 9:16' },
        { value: '4:3', label: '▭ 4:3' }, { value: '3:4', label: '▯ 3:4' }, { value: '3:2', label: '▬ 3:2' }, { value: '2:3', label: '▮ 2:3' },
        { value: '5:4', label: '▭ 5:4' }, { value: '4:5', label: '▯ 4:5' }, { value: '21:9', label: '▬ 21:9' }
      ], default: '1:1' },
      { name: 'resolution', type: 'select', label: 'Разрешение', options: [
        { value: '1K', label: '1K' }, { value: '2K', label: '2K' }, { value: '4K', label: '4K' }
      ], default: '1K' },
      { name: 'output_format', type: 'select', label: 'Формат', options: [{ value: 'PNG', label: 'PNG' }, { value: 'JPG', label: 'JPG' }], default: 'PNG' },
    ], requiresImage: false },

  // ========== GROK IMAGINE (IMAGE) ==========
  { versionModel: 'Grok imagine', marketModel: 'Grok', modelType: 'image',
    generationTypes: ['text-to-image'],
    modelNames: [{ name: 'grok-imagine' }],
    params: [
      { name: 'n', type: 'number', label: 'Количество', min: 1, max: 10, default: 1 },
      { name: 'aspectRatio', type: 'select', label: 'Соотношение сторон', options: [
        { value: '1:1', label: '■ 1:1' }, { value: '3:2', label: '▬ 3:2' }, { value: '2:3', label: '▮ 2:3' }
      ], default: '1:1' },
    ], requiresImage: false },

  // ========== QWEN IMAGE ==========
  { versionModel: 'Qwen Image', marketModel: 'Qwen', modelType: 'image',
    generationTypes: ['text-to-image', 'image-to-image'],
    modelNames: [{ name: 'qwen-image' }],
    params: [
      { name: 'aspectRatio', type: 'select', label: 'Соотношение сторон', options: [
        { value: '1:1', label: '■ 1:1' }, { value: '16:9', label: '▬ 16:9' }, { value: '9:16', label: '▮ 9:16' },
        { value: '4:3', label: '▭ 4:3' }, { value: '3:4', label: '▯ 3:4' }
      ], default: '1:1' },
      { name: 'output_format', type: 'select', label: 'Формат', options: [{ value: 'PNG', label: 'PNG' }, { value: 'JPEG', label: 'JPEG' }], default: 'PNG' },
      { name: 'strength', type: 'number', label: 'Strength (0=сохранить, 1=переделать)', min: 0.0, max: 1.0, step: 0.1, default: 0.7 },
      { name: 'acceleration', type: 'select', label: 'Ускорение', options: [
        { value: 'None', label: 'None' }, { value: 'Regular', label: 'Regular' }, { value: 'High', label: 'High' }
      ], default: 'None' },
      { name: 'negative_prompt', type: 'text', label: 'Негативный промпт' },
      { name: 'num_inference_steps', type: 'number', label: 'Inference Steps', min: 10, max: 100, default: 50 },
      { name: 'guidance_scale', type: 'number', label: 'Guidance Scale', min: 1.0, max: 20.0, step: 0.5, default: 7.5 },
      { name: 'seed', type: 'number', label: 'Seed', min: 0, max: 999999999 },
      { name: 'mode', type: 'select', label: 'Режим', options: [
        { value: 'standard', label: 'Standard' }, { value: 'fast', label: 'Fast' }, { value: 'ultra', label: 'Ultra' }
      ], default: 'standard' },
    ], requiresImage: false },

  // ========== TOPAZ LABS ==========
  { versionModel: 'Topaz Labs', marketModel: 'Topaz', modelType: 'image',
    generationTypes: ['image-to-image'],
    modelNames: [{ resolution: '2K', name: 'topaz-upscale-2k' }, { resolution: '4K', name: 'topaz-upscale-4k' }, { resolution: '8K', name: 'topaz-upscale-8k' }],
    params: [
      { name: 'scale', type: 'select', label: 'Увеличение', options: [
        { value: '2K', label: '2K' }, { value: '4K', label: '4K' }, { value: '8K', label: '8K' }
      ], default: '2K' },
      { name: 'output_format', type: 'select', label: 'Формат', options: [
        { value: 'jpg', label: 'JPG' }, { value: 'png', label: 'PNG' }, { value: 'webp', label: 'WebP' }
      ], default: 'jpg' },
    ], requiresImage: true },

  // ========== VIDEO MODELS ==========
  { versionModel: 'Gen 3', marketModel: 'Runway', modelType: 'video',
    generationTypes: ['text-to-video', 'image-to-video'],
    modelNames: [{ quality: '720p', duration: '5', name: 'runway-gen3-720p-5s' }, { quality: '720p', duration: '10', name: 'runway-gen3-720p-10s' }, { quality: '1080p', duration: '5', name: 'runway-gen3-1080p-5s' }], params: [
      { name: 'aspectRatio', type: 'select', label: 'Соотношение сторон', options: [
        { value: '16:9', label: '▬ 16:9' }, { value: '9:16', label: '▮ 9:16' }, { value: '1:1', label: '■ 1:1' }
      ], default: '16:9' },
      { name: 'duration', type: 'select', label: 'Длительность', options: [
        { value: '5', label: '5 сек' }, { value: '10', label: '10 сек' }
      ], default: '5' },
      { name: 'quality', type: 'select', label: 'Качество', options: [
        { value: '720p', label: '720p' }, { value: '1080p', label: '1080p (только 5 сек)', disabledDuration: '10' }
      ], default: '720p' },
    ], requiresImage: false },

  { versionModel: 'Veo 3', marketModel: 'Google', modelType: 'video',
    generationTypes: ['text-to-video', 'image-to-video'],
    modelNames: [{ name: 'veo-3' }], params: [...commonVideoParams], requiresImage: false },

  { versionModel: 'Veo 3.1', marketModel: 'Google', modelType: 'video',
    generationTypes: ['text-to-video', 'image-to-video'],
    modelNames: [{ mode: 'Quality', name: 'veo3_1' }, { mode: 'Fast', name: 'veo3_1_fast' }], params: [
      { name: 'mode', type: 'select', label: 'Режим', options: [
        { value: 'Fast', label: 'Fast' }, { value: 'Quality', label: 'Quality' }
      ], default: 'Fast' },
      { name: 'aspectRatio', type: 'select', label: 'Соотношение сторон', options: [
        { value: '16:9', label: '▬ 16:9' }, { value: '9:16', label: '▮ 9:16' }, { value: '1:1', label: '■ 1:1' }
      ], default: '16:9' },
      { name: 'enableTranslation', type: 'boolean', label: 'Авто-перевод промпта', default: true },
      { name: 'seeds', type: 'number', label: 'Seed', min: 10000, max: 99999, step: 1 },
    ], requiresImage: false },

  { versionModel: 'Grok imagine', marketModel: 'Grok', modelType: 'video',
    generationTypes: ['text-to-video', 'image-to-video'],
    modelNames: [{ name: 'grok' }], params: [
      ...commonVideoParams,
      { name: 'grokMode', type: 'select', label: 'Режим', options: [
        { value: 'normal', label: 'Normal' },
        { value: 'fun', label: 'Fun' },
        { value: 'spicy', label: 'Spicy' }
      ], default: 'normal' },
    ], requiresImage: false },

  // ========== SEEDANCE V1 (BYTEDANCE) ==========
  { versionModel: 'Seedance V1', marketModel: 'ByteDance', modelType: 'video',
    generationTypes: ['text-to-video', 'image-to-video'],
    modelNames: [
      { name: 'seedance-v1-lite' },
      { name: 'seedance-v1-pro' }
    ], params: [
      { name: 'duration', type: 'select', label: 'Длительность', options: [
        { value: '5', label: '5 сек' }, { value: '10', label: '10 сек' }
      ], default: '5' },
      { name: 'aspectRatio', type: 'select', label: 'Соотношение сторон', options: [
        { value: '16:9', label: '▬ 16:9' }, { value: '9:16', label: '▮ 9:16' }, { value: '1:1', label: '■ 1:1' }
      ], default: '16:9' },
      { name: 'mode', type: 'select', label: 'Режим', options: [
        { value: 'Lite', label: 'Lite' }, { value: 'Pro', label: 'Pro' }, { value: 'Fast', label: 'Fast' }
      ], default: 'Lite' },
      { name: 'resolution', type: 'select', label: 'Разрешение', options: [
        { value: '720p', label: '720p' }, { value: '1080p', label: '1080p' }
      ], default: '720p' },
      { name: 'seed', type: 'number', label: 'Seed', min: 0, max: 999999999 },
    ], requiresImage: false },

  // ========== WAN 2.6 (ALIBABA) ==========
  { versionModel: 'Wan 2.6', marketModel: 'Alibaba', modelType: 'video',
    generationTypes: ['text-to-video', 'image-to-video'],
    modelNames: [
      { name: 'wan2.6-text-to-video' },
      { name: 'wan2.6-image-to-video' }
    ], params: [
      { name: 'resolution', type: 'select', label: 'Разрешение', options: [
        { value: '720p', label: '720p' }, { value: '1080p', label: '1080p' }
      ], default: '720p' },
      { name: 'duration', type: 'select', label: 'Длительность', options: [
        { value: '5', label: '5 сек' }, { value: '10', label: '10 сек' }, { value: '15', label: '15 сек' }
      ], default: '5' },
    ], requiresImage: false },

  // ========== KLING 2.6 ==========
  { versionModel: 'Kling 2.6', marketModel: 'Kling', modelType: 'video',
    generationTypes: ['text-to-video', 'image-to-video'],
    modelNames: [
      { name: 'kling2.6-text-to-video' },
      { name: 'kling2.6-image-to-video' },
      { name: 'kling2.6-text-to-video-audio' }
    ], params: [
      { name: 'duration', type: 'select', label: 'Длительность', options: [
        { value: '5', label: '5 сек' }, { value: '10', label: '10 сек' }
      ], default: '5' },
      { name: 'enableAudio', type: 'select', label: 'Создать звук', options: [{ value: 'true', label: 'Да' }, { value: 'false', label: 'Нет' }], default: 'false' },
      { name: 'aspectRatio', type: 'select', label: 'Соотношение сторон', options: [
        { value: '16:9', label: '▬ 16:9' }, { value: '9:16', label: '▮ 9:16' }, { value: '1:1', label: '■ 1:1' }
      ], default: '16:9' },
    ], requiresImage: false },
];

export function getModelConfig(versionModel: string, modelType?: 'image' | 'video'): ModelConfig | undefined {
  return modelConfigs.find(c => c.versionModel === versionModel && (!modelType || c.modelType === modelType));
}

export function getModelName(config: ModelConfig, params?: Record<string, any>): string {
  const resolution = params?.resolution || params?.scale;
  const quality = params?.quality;
  const duration = params?.duration;
  const mode = params?.mode;
  if (config.modelNames.length > 1) {
    const match = config.modelNames.find(m =>
      (!resolution || m.resolution === resolution) && (!mode || m.mode === mode) && (!quality || m.quality === quality) && (!duration || m.duration === duration)
    );
    if (match) return match.name;
  }
  return config.modelNames[0].name;
}

export function supportsImageInput(config: ModelConfig): boolean {
  return config.generationTypes.some(t => t.includes('image-to'));
}
