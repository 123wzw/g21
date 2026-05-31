import { HashAlgorithm } from './imageHash';

export interface FrameMetadata {
  frameIndex: number;
  timestamp: number;
  width: number;
  height: number;
  luminanceHistogram: number[];
  avgLuminance: number;
  pixelData?: Uint8Array;
  imageHash?: string;
  similarity?: number;
  isKeyFrame?: boolean;
}

export interface KeyFrame {
  frameIndex: number;
  timestamp: number;
  similarity: number;
  hash: string;
  width: number;
  height: number;
  avgLuminance: number;
}

export interface Marker {
  id: string;
  frameIndex: number;
  timestamp: number;
  x: number;
  y: number;
  type: 'point' | 'region';
  label?: string;
  color: string;
  createdAt: number;
}

export type WebTransportMessageType = 'frame' | 'marker' | 'control' | 'status' | 'keyframe';

export interface WebTransportMessage<T = unknown> {
  type: WebTransportMessageType;
  data: T;
  timestamp: number;
}

export interface KeyFrameMessage {
  keyFrame: KeyFrame;
  totalKeyFrames: number;
}

export interface ControlMessage {
  action: 'start' | 'pause' | 'stop' | 'config';
  payload?: Record<string, unknown> | Partial<VideoConfig>;
}

export interface StatusMessage {
  status: 'connected' | 'disconnected' | 'processing' | 'error';
  message?: string;
  fps?: number;
  latency?: number;
  keyFrameCount?: number;
}

export interface VideoConfig {
  frameRate: number;
  outputWidth: number;
  outputHeight: number;
  sendPixelData: boolean;
  keyFrameThreshold: number;
  hashAlgorithm: HashAlgorithm;
  hashSize: number;
  enableKeyFrameDetection: boolean;
}

export const DEFAULT_VIDEO_CONFIG: VideoConfig = {
  frameRate: 5,
  outputWidth: 640,
  outputHeight: 480,
  sendPixelData: true,
  keyFrameThreshold: 0.85,
  hashAlgorithm: 'ahash',
  hashSize: 8,
  enableKeyFrameDetection: true,
};

export const MARKER_COLORS = [
  '#EF4444',
  '#F59E0B',
  '#10B981',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
];
