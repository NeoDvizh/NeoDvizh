import { create } from 'zustand';
import { videoApi, type VideoTask, type CreateVideoInput } from '@/lib/api';

// Track active polling intervals
const pollingIntervals = new Map<string, NodeJS.Timeout>();

interface VideoState {
  videos: VideoTask[];
  currentVideo: VideoTask | null;
  isLoading: boolean;
  isCreating: boolean;
  error: string | null;
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  } | null;

  // Actions
  fetchVideos: (page?: number, limit?: number, status?: string) => Promise<void>;
  fetchVideo: (id: string) => Promise<void>;
  createVideo: (data: CreateVideoInput) => Promise<VideoTask>;
  cancelVideo: (id: string) => Promise<void>;
  deleteVideo: (id: string) => Promise<void>;
  startPolling: (id: string) => void;
  stopPolling: (id: string) => void;
  stopAllPolling: () => void;
  clearError: () => void;
}

export const useVideoStore = create<VideoState>()((set, get) => ({
  videos: [],
  currentVideo: null,
  isLoading: false,
  isCreating: false,
  error: null,
  meta: null,

  fetchVideos: async (page = 1, limit = 20, status) => {
    set({ isLoading: true, error: null });
    try {
      const response = await videoApi.getAll(page, limit, status);
      set({
        videos: response.items || [],
        meta: response.meta as VideoState['meta'],
        isLoading: false,
      });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch videos',
        isLoading: false,
        videos: [],
      });
    }
  },

  fetchVideo: async (id) => {
    set({ isLoading: true, error: null });
    try {
      const video = await videoApi.getById(id);
      set({ currentVideo: video, isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch video',
        isLoading: false,
      });
    }
  },

  createVideo: async (data) => {
    set({ isCreating: true, error: null });
    try {
      const video = await videoApi.create(data);
      set((state) => ({
        videos: [video, ...(state.videos || [])],
        isCreating: false,
      }));
      return video;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to create video',
        isCreating: false,
      });
      throw error;
    }
  },

  cancelVideo: async (id) => {
    try {
      await videoApi.cancel(id);
      set((state) => ({
        videos: (state.videos || []).map((v) =>
          v.id === id ? { ...v, status: 'cancelled' as const } : v
        ),
      }));
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to cancel video',
      });
    }
  },

  deleteVideo: async (id) => {
    try {
      await videoApi.delete(id);
      set((state) => ({
        videos: (state.videos || []).filter((v) => v.id !== id),
      }));
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to delete video',
      });
    }
  },

  startPolling: (id: string) => {
    // Don't start if already polling
    if (pollingIntervals.has(id)) return;

    const poll = async () => {
      try {
        const video = await videoApi.getById(id);
        set((state) => ({
          videos: (state.videos || []).map((v) => (v.id === id ? video : v)),
          currentVideo: state.currentVideo?.id === id ? video : state.currentVideo,
        }));

        // Stop polling if video is no longer processing
        if (video.status !== 'queued' && video.status !== 'processing') {
          get().stopPolling(id);
        }
      } catch {
        // Stop polling on error
        get().stopPolling(id);
      }
    };

    // Initial poll
    poll();
    // Set interval for subsequent polls
    const interval = setInterval(poll, 5000);
    pollingIntervals.set(id, interval);
  },

  stopPolling: (id: string) => {
    const interval = pollingIntervals.get(id);
    if (interval) {
      clearInterval(interval);
      pollingIntervals.delete(id);
    }
  },

  stopAllPolling: () => {
    pollingIntervals.forEach((interval) => clearInterval(interval));
    pollingIntervals.clear();
  },

  clearError: () => set({ error: null }),
}));
