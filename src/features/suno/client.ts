import { env } from '../../shared/config/env';
import { kieAiLogger } from '../../shared/lib/logger';
import { KieAiError } from '../../shared/lib/errors';
import { SUNO_STATUS } from '../../shared/config/constants';
import type { SunoModel, SunoStatus } from '../../shared/types';

const KIE_AI_BASE_URL = 'https://api.kie.ai';

// Suno response types
export interface SunoGenerateResponse {
  code: number;
  msg: string;
  data: {
    taskId: string;
  };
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

export interface SunoRecordInfo {
  taskId: string;
  status: SunoStatus;
  errorMessage?: string;
  response?: {
    sunoData: SunoTrack[];
  };
}

export interface SunoStatusResponse {
  code: number;
  msg: string;
  data: SunoRecordInfo;
}

// Generate music with Suno
export const generateMusic = async (params: {
  prompt: string;
  customMode?: boolean;
  instrumental?: boolean;
  model?: SunoModel;
  style?: string;
  title?: string;
  negativeTags?: string;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    prompt,
    customMode = false,
    instrumental = false,
    model = 'V3_5',
    style,
    title,
    negativeTags,
    callBackUrl,
  } = params;

  const payload: Record<string, unknown> = {
    prompt,
    customMode,
    instrumental,
    model,
  };

  if (customMode) {
    if (style) payload.style = style;
    if (title) payload.title = title;
  }

  if (negativeTags) payload.negativeTags = negativeTags;
  if (callBackUrl) payload.callBackUrl = callBackUrl;

  kieAiLogger.info({ model, customMode, instrumental }, 'Creating Suno music task');

  try {
    const response = await fetch(`${KIE_AI_BASE_URL}/api/v1/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.KIE_AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json() as SunoGenerateResponse;

    if (!response.ok || result.code !== 200) {
      kieAiLogger.error({ status: response.status, error: result }, 'Suno API error');
      throw new KieAiError(result.msg || `API returned ${response.status}`, { response: result });
    }

    kieAiLogger.info({ taskId: result.data.taskId }, 'Suno task created');
    
    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    
    kieAiLogger.error({ error }, 'Failed to create Suno task');
    throw new KieAiError('Failed to connect to Suno API', {
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Generate lyrics with Suno
export const generateLyrics = async (params: {
  prompt: string;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const { prompt, callBackUrl } = params;

  const payload: Record<string, unknown> = { prompt };
  if (callBackUrl) payload.callBackUrl = callBackUrl;

  kieAiLogger.info('Creating Suno lyrics task');

  try {
    const response = await fetch(`${KIE_AI_BASE_URL}/api/v1/lyrics`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.KIE_AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json() as SunoGenerateResponse;

    if (!response.ok || result.code !== 200) {
      kieAiLogger.error({ status: response.status, error: result }, 'Suno lyrics API error');
      throw new KieAiError(result.msg || `API returned ${response.status}`, { response: result });
    }

    kieAiLogger.info({ taskId: result.data.taskId }, 'Suno lyrics task created');
    
    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    
    kieAiLogger.error({ error }, 'Failed to create Suno lyrics task');
    throw new KieAiError('Failed to generate lyrics', {
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Extend music with Suno
export const extendMusic = async (params: {
  audioId: string;
  defaultParamFlag?: boolean;
  model?: SunoModel;
  prompt?: string;
  style?: string;
  title?: string;
  continueAt?: number;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const {
    audioId,
    defaultParamFlag = false,
    model = 'V3_5',
    prompt,
    style,
    title,
    continueAt,
    callBackUrl,
  } = params;

  const payload: Record<string, unknown> = {
    audioId,
    defaultParamFlag,
    model,
  };

  if (prompt) payload.prompt = prompt;
  if (style) payload.style = style;
  if (title) payload.title = title;
  if (continueAt !== undefined) payload.continueAt = continueAt;
  if (callBackUrl) payload.callBackUrl = callBackUrl;

  kieAiLogger.info({ audioId, model }, 'Extending Suno music');

  try {
    const response = await fetch(`${KIE_AI_BASE_URL}/api/v1/generate/extend`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.KIE_AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json() as SunoGenerateResponse;

    if (!response.ok || result.code !== 200) {
      kieAiLogger.error({ status: response.status, error: result }, 'Suno extend API error');
      throw new KieAiError(result.msg || `API returned ${response.status}`, { response: result });
    }

    kieAiLogger.info({ taskId: result.data.taskId }, 'Suno music extension started');
    
    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    
    kieAiLogger.error({ error }, 'Failed to extend Suno music');
    throw new KieAiError('Failed to extend music', {
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Boost music style (for V4_5 models)
export const boostMusicStyle = async (content: string): Promise<string> => {
  kieAiLogger.info('Boosting music style');

  try {
    const response = await fetch(`${KIE_AI_BASE_URL}/api/v1/style/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.KIE_AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ content }),
    });

    const result = await response.json() as { code: number; msg: string; data: { result: string } };

    if (!response.ok || result.code !== 200) {
      throw new KieAiError(result.msg || 'Failed to boost style');
    }

    return result.data.result;
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    throw new KieAiError('Failed to boost music style', {
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Get Suno task status
export const getSunoTaskStatus = async (taskId: string): Promise<{
  status: 'pending' | 'completed' | 'failed';
  sunoStatus: SunoStatus;
  tracks?: SunoTrack[];
  error?: string;
  rawData: SunoRecordInfo;
}> => {
  try {
    const response = await fetch(
      `${KIE_AI_BASE_URL}/api/v1/generate/record-info?taskId=${taskId}`,
      {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${env.KIE_AI_API_KEY}`,
        },
      }
    );

    const result = await response.json() as SunoStatusResponse;

    if (!response.ok || result.code !== 200) {
      throw new KieAiError(result.msg || `API returned ${response.status}`, { response: result });
    }

    const data = result.data;
    
    let status: 'pending' | 'completed' | 'failed';
    let tracks: SunoTrack[] | undefined;
    let error: string | undefined;

    switch (data.status) {
      case SUNO_STATUS.PENDING:
        status = 'pending';
        break;
      case SUNO_STATUS.SUCCESS:
      case SUNO_STATUS.FIRST_SUCCESS:
      case SUNO_STATUS.TEXT_SUCCESS:
        status = 'completed';
        tracks = data.response?.sunoData;
        break;
      case SUNO_STATUS.CREATE_TASK_FAILED:
      case SUNO_STATUS.GENERATE_AUDIO_FAILED:
      case SUNO_STATUS.CALLBACK_EXCEPTION:
      case SUNO_STATUS.SENSITIVE_WORD_ERROR:
      default:
        status = 'failed';
        error = data.errorMessage || data.status || 'Generation failed';
        break;
    }

    return {
      status,
      sunoStatus: data.status,
      tracks,
      error,
      rawData: data,
    };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    
    kieAiLogger.error({ error, taskId }, 'Failed to get Suno task status');
    throw new KieAiError('Failed to get Suno task status', {
      taskId,
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Poll for Suno task completion
export const waitForSunoTaskCompletion = async (
  taskId: string,
  options: {
    pollingInterval?: number;
    timeout?: number;
  } = {}
): Promise<{
  status: 'completed' | 'failed' | 'timeout';
  tracks?: SunoTrack[];
  error?: string;
}> => {
  const { pollingInterval = 10000, timeout = 600000 } = options;
  const startTime = Date.now();

  kieAiLogger.info({ taskId, pollingInterval, timeout }, 'Starting Suno polling');

  while (Date.now() - startTime < timeout) {
    const result = await getSunoTaskStatus(taskId);

    if (result.status === 'completed') {
      kieAiLogger.info({ taskId, trackCount: result.tracks?.length }, 'Suno task completed');
      return {
        status: 'completed',
        tracks: result.tracks,
      };
    }

    if (result.status === 'failed') {
      kieAiLogger.warn({ taskId, error: result.error }, 'Suno task failed');
      return {
        status: 'failed',
        error: result.error,
      };
    }

    kieAiLogger.debug({ taskId, sunoStatus: result.sunoStatus }, 'Suno task still processing');
    await new Promise(resolve => setTimeout(resolve, pollingInterval));
  }

  kieAiLogger.warn({ taskId, timeout }, 'Suno task polling timed out');
  return {
    status: 'timeout',
    error: 'Music generation timed out',
  };
};

// Convert audio to WAV format
export const convertToWav = async (params: {
  taskId: string;
  audioId: string;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const { taskId, audioId, callBackUrl } = params;

  const payload: Record<string, unknown> = { taskId, audioId };
  if (callBackUrl) payload.callBackUrl = callBackUrl;

  kieAiLogger.info({ taskId, audioId }, 'Converting Suno audio to WAV');

  try {
    const response = await fetch(`${KIE_AI_BASE_URL}/api/v1/wav/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.KIE_AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json() as SunoGenerateResponse;

    if (!response.ok || result.code !== 200) {
      throw new KieAiError(result.msg || `API returned ${response.status}`, { response: result });
    }

    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    throw new KieAiError('Failed to convert to WAV', {
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Separate vocals from audio
export const separateVocals = async (params: {
  taskId: string;
  audioId: string;
  callBackUrl?: string;
}): Promise<{ taskId: string }> => {
  const { taskId, audioId, callBackUrl } = params;

  const payload: Record<string, unknown> = { taskId, audioId };
  if (callBackUrl) payload.callBackUrl = callBackUrl;

  kieAiLogger.info({ taskId, audioId }, 'Separating vocals from Suno audio');

  try {
    const response = await fetch(`${KIE_AI_BASE_URL}/api/v1/separate/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.KIE_AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json() as SunoGenerateResponse;

    if (!response.ok || result.code !== 200) {
      throw new KieAiError(result.msg || `API returned ${response.status}`, { response: result });
    }

    return { taskId: result.data.taskId };
  } catch (error) {
    if (error instanceof KieAiError) throw error;
    throw new KieAiError('Failed to separate vocals', {
      originalError: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
