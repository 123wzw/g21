import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import {
  FrameMetadata,
  Marker,
  StatusMessage,
  VideoConfig,
  DEFAULT_VIDEO_CONFIG,
  MARKER_COLORS,
  KeyFrame,
  KeyFrameMessage,
} from '../../shared/types';

interface VideoState {
  connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'processing' | 'error';
  statusMessage: string;
  currentFrame: FrameMetadata | null;
  frames: FrameMetadata[];
  keyFrames: KeyFrame[];
  markers: Marker[];
  videoConfig: VideoConfig;
  fps: number;
  latency: number;
  keyFrameCount: number;
  selectedMarkerType: 'point' | 'region';
  selectedColorIndex: number;
  maxCachedFrames: number;

  setConnectionStatus: (status: VideoState['connectionStatus'], message?: string) => void;
  setCurrentFrame: (frame: FrameMetadata) => void;
  addKeyFrame: (keyFrameMessage: KeyFrameMessage) => void;
  jumpToKeyFrame: (frameIndex: number) => void;
  clearKeyFrames: () => void;
  addMarker: (x: number, y: number, frameIndex: number, timestamp: number) => void;
  removeMarker: (id: string) => void;
  clearMarkers: () => void;
  setVideoConfig: (config: Partial<VideoConfig>) => void;
  updateStatus: (status: StatusMessage) => void;
  setSelectedMarkerType: (type: 'point' | 'region') => void;
  setSelectedColorIndex: (index: number) => void;
  clearFrames: () => void;
}

const MAX_CACHED_FRAMES = 30;

export const useVideoStore = create<VideoState>((set, get) => ({
  connectionStatus: 'disconnected',
  statusMessage: 'Disconnected from server',
  currentFrame: null,
  frames: [],
  keyFrames: [],
  markers: [],
  videoConfig: { ...DEFAULT_VIDEO_CONFIG },
  fps: 0,
  latency: 0,
  keyFrameCount: 0,
  selectedMarkerType: 'point',
  selectedColorIndex: 0,
  maxCachedFrames: MAX_CACHED_FRAMES,

  setConnectionStatus: (status, message) => {
    set({
      connectionStatus: status,
      statusMessage: message || status,
    });
  },

  setCurrentFrame: (frame) => {
    set((state) => {
      const newFrames = [...state.frames, frame];
      const excess = newFrames.length - MAX_CACHED_FRAMES;
      if (excess > 0) {
        newFrames.splice(0, excess);
      }
      return {
        currentFrame: frame,
        frames: newFrames,
      };
    });
  },

  addKeyFrame: (keyFrameMessage) => {
    set((state) => ({
      keyFrames: [...state.keyFrames, keyFrameMessage.keyFrame],
      keyFrameCount: keyFrameMessage.totalKeyFrames,
    }));
  },

  jumpToKeyFrame: (frameIndex) => {
    const { frames } = get();
    const targetFrame = frames.find(f => f.frameIndex === frameIndex);
    if (targetFrame) {
      set({ currentFrame: targetFrame });
    }
  },

  clearKeyFrames: () => {
    set({ keyFrames: [], keyFrameCount: 0 });
  },

  addMarker: (x, y, frameIndex, timestamp) => {
    const { selectedMarkerType, selectedColorIndex } = get();
    const marker: Marker = {
      id: uuidv4(),
      frameIndex,
      timestamp,
      x,
      y,
      type: selectedMarkerType,
      color: MARKER_COLORS[selectedColorIndex],
      createdAt: Date.now(),
    };
    set((state) => ({
      markers: [...state.markers, marker],
    }));
  },

  removeMarker: (id) => {
    set((state) => ({
      markers: state.markers.filter((m) => m.id !== id),
    }));
  },

  clearMarkers: () => {
    set({ markers: [] });
  },

  setVideoConfig: (config) => {
    set((state) => ({
      videoConfig: { ...state.videoConfig, ...config },
    }));
  },

  updateStatus: (status) => {
    set({
      fps: status.fps || 0,
      latency: status.latency || 0,
      keyFrameCount: status.keyFrameCount ?? get().keyFrameCount,
    });
    if (status.status === 'error') {
      set({
        connectionStatus: 'error',
        statusMessage: status.message || 'Error occurred',
      });
    }
  },

  setSelectedMarkerType: (type) => {
    set({ selectedMarkerType: type });
  },

  setSelectedColorIndex: (index) => {
    set({ selectedColorIndex: index });
  },

  clearFrames: () => {
    set((state) => {
      state.frames.forEach((f) => {
        if (f.pixelData) {
          f.pixelData = null as any;
        }
      });
      return { frames: [], currentFrame: null, keyFrames: [], keyFrameCount: 0 };
    });
  },
}));
