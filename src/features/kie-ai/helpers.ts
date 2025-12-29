/**
 * KIE AI Helper Functions
 * 
 * Model detection and format conversion utilities.
 */

import type { KieAiModel, AspectRatio } from '../../shared/types';
import type { SoraAspectRatio, SoraDuration } from './types';

export const KIE_AI_BASE_URL = 'https://api.kie.ai';

// ==========================================
// Model Detection Helpers
// ==========================================

/**
 * Check if model is Sora 2 based
 */
export const isSora2Model = (model: KieAiModel): boolean => {
  return model === 'sora2' || model === 'sora2-pro';
};

/**
 * Check if model is Runway-based
 */
export const isRunwayModel = (model: KieAiModel): boolean => {
  return model === 'runway';
};

/**
 * Check if model is Veo 3.1 (latest generation)
 */
export const isVeo31Model = (model: KieAiModel): boolean => {
  return model === 'veo3_1' || model === 'veo3_1_fast';
};

/**
 * Check if model is any Veo model
 */
export const isVeoModel = (model: KieAiModel): boolean => {
  return !isRunwayModel(model) && !isSora2Model(model);
};

// ==========================================
// API Endpoint Helpers
// ==========================================

/**
 * Get the appropriate API endpoint based on model
 */
export const getApiEndpoint = (model: KieAiModel, action: 'generate' | 'record-info'): string => {
  if (isRunwayModel(model)) {
    const runwayAction = action === 'record-info' ? 'record-detail' : action;
    return `${KIE_AI_BASE_URL}/api/v1/runway/${runwayAction}`;
  }
  if (isSora2Model(model)) {
    // Sora 2 uses the jobs API
    return action === 'generate' 
      ? `${KIE_AI_BASE_URL}/api/v1/jobs/createTask`
      : `${KIE_AI_BASE_URL}/api/v1/jobs/recordInfo`;
  }
  // Veo models use the veo API
  return `${KIE_AI_BASE_URL}/api/v1/veo/${action}`;
};

// ==========================================
// Format Conversion Helpers
// ==========================================

/**
 * Convert standard AspectRatio to Sora format
 */
export const toSoraAspectRatio = (aspectRatio: AspectRatio): SoraAspectRatio => {
  // 16:9 = landscape, 9:16 = portrait, 1:1 defaults to landscape
  switch (aspectRatio) {
    case '9:16':
      return 'portrait';
    case '16:9':
    case '1:1':
    default:
      return 'landscape';
  }
};

/**
 * Convert duration to Sora format
 */
export const toSoraDuration = (duration?: '5' | '8'): SoraDuration => {
  // Map 5 -> 10 (shortest), 8 -> 15 (longest)
  return duration === '5' ? '10' : '15';
};

/**
 * Check if URL is publicly accessible (not localhost)
 */
export const isPubliclyAccessible = (url: string): boolean => {
  return !url.includes('localhost') && !url.includes('127.0.0.1');
};

// ============================================
// NEW MODEL MAPPINGS: WAN 2.6, KLING 2.6, SEEDANCE 1
// ============================================

export const MODEL_NAME_MAPPING: Record<string, string> = {
  // WAN 2.6
  'wan_2_6_text': 'wan/2-6-text-to-video',
  'wan_2_6_image': 'wan/2-6-image-to-video',
  
  // KLING 2.6
  'kling_2_6_text': 'kling-2.6/text-to-video',
  'kling_2_6_image': 'kling-2.6/image-to-video',
  
  // SEEDANCE 1 (Bytedance V1 Pro)
  'seedance_1_text': 'bytedance/v1-pro-text-to-video',
  'seedance_1_image': 'bytedance/v1-pro-image-to-video',
};

export function getApiModelName(internalName: string): string {
  return MODEL_NAME_MAPPING[internalName] || internalName;
}

export function getGenerationType(modelId: string): 'text' | 'image' {
  if (modelId.includes('image')) return 'image';
  if (modelId.includes('text')) return 'text';
  return 'text';
}
