import { execFile } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { FrameMetadata, VideoConfig, KeyFrame } from '../../shared/types';
import { calculateLuminanceHistogram } from './histogram';
import { calculateImageHash, isKeyFrame, calculateSimilarity } from '../../shared/imageHash';

const execFileAsync = promisify(execFile);

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof (window as any).document !== 'undefined';
}

async function checkFFmpegAvailable(): Promise<boolean> {
  try {
    await execFileAsync('ffmpeg', ['-version']);
    return true;
  } catch {
    return false;
  }
}

function generateMockFrame(
  frameIndex: number,
  config: VideoConfig
): FrameMetadata {
  const pixelCount = config.outputWidth * config.outputHeight;
  const pixelData = new Uint8Array(pixelCount * 4);

  const baseBrightness = (Math.sin(frameIndex * 0.1) + 1) * 127;

  for (let i = 0; i < pixelCount; i++) {
    const x = i % config.outputWidth;
    const y = Math.floor(i / config.outputWidth);

    const gradient = (x / config.outputWidth) * 255;
    const variation = Math.sin((x + y + frameIndex * 10) * 0.05) * 30;

    const r = Math.max(0, Math.min(255, baseBrightness + gradient * 0.3 + variation));
    const g = Math.max(0, Math.min(255, baseBrightness + gradient * 0.5 + variation * 0.8));
    const b = Math.max(0, Math.min(255, baseBrightness + gradient * 0.7 - variation * 0.5));

    pixelData[i * 4] = r;
    pixelData[i * 4 + 1] = g;
    pixelData[i * 4 + 2] = b;
    pixelData[i * 4 + 3] = 255;
  }

  const { histogram, avgLuminance } = calculateLuminanceHistogram(
    pixelData,
    config.outputWidth,
    config.outputHeight
  );

  return {
    frameIndex,
    timestamp: frameIndex / config.frameRate,
    width: config.outputWidth,
    height: config.outputHeight,
    luminanceHistogram: histogram,
    avgLuminance,
    pixelData: config.sendPixelData ? pixelData : undefined,
  };
}

export class FrameProcessor {
  private ffmpegAvailable = false;
  private initialized = false;
  private frameIndex = 0;
  private useMockData = false;
  private tempDir: string = '';
  private lastImageHash: string = '';
  private keyFrames: KeyFrame[] = [];

  async init(): Promise<void> {
    if (this.initialized) return;

    if (isBrowser()) {
      try {
        const { FFmpeg } = await import('@ffmpeg/ffmpeg');
        const { fetchFile, toBlobURL } = await import('@ffmpeg/util');

        const ffmpeg = new FFmpeg();
        const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';

        ffmpeg.on('log', ({ message }: { message: string }) => {
          console.log('[FFmpeg]', message);
        });

        await ffmpeg.load({
          coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
          wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
        });

        (this as any).ffmpeg = ffmpeg;
        (this as any).fetchFile = fetchFile;
        this.ffmpegAvailable = true;
        console.log('[FrameProcessor] FFmpeg.wasm initialized in browser');
      } catch (e) {
        console.warn('[FrameProcessor] FFmpeg.wasm not available in browser, using mock data:', e);
        this.useMockData = true;
      }
    } else {
      this.ffmpegAvailable = await checkFFmpegAvailable();

      if (this.ffmpegAvailable) {
        console.log('[FrameProcessor] System FFmpeg available');
      } else {
        console.warn('[FrameProcessor] FFmpeg not found on system, using mock data for demonstration');
        this.useMockData = true;
      }

      this.tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-analysis-'));
    }

    this.initialized = true;
    this.frameIndex = 0;
    this.lastImageHash = '';
    this.keyFrames = [];
  }

  resetFrameIndex(): void {
    this.frameIndex = 0;
    this.lastImageHash = '';
    this.keyFrames = [];
  }

  getKeyFrames(): KeyFrame[] {
    return [...this.keyFrames];
  }

  private processFrameHash(
    frame: FrameMetadata,
    config: VideoConfig
  ): FrameMetadata {
    if (!config.enableKeyFrameDetection) {
      return { ...frame, isKeyFrame: false, similarity: 1, imageHash: '' };
    }

    if (!frame.pixelData) {
      return { ...frame, isKeyFrame: this.lastImageHash === '', similarity: 1, imageHash: '' };
    }

    const imageHash = calculateImageHash(
      frame.pixelData,
      frame.width,
      frame.height,
      config.hashAlgorithm,
      config.hashSize
    );

    const { isKey, similarity } = isKeyFrame(
      imageHash,
      this.lastImageHash,
      config.keyFrameThreshold
    );

    if (isKey) {
      const keyFrame: KeyFrame = {
        frameIndex: frame.frameIndex,
        timestamp: frame.timestamp,
        similarity,
        hash: imageHash,
        width: frame.width,
        height: frame.height,
        avgLuminance: frame.avgLuminance,
      };
      this.keyFrames.push(keyFrame);
    }

    this.lastImageHash = imageHash;

    return {
      ...frame,
      imageHash,
      similarity,
      isKeyFrame: isKey,
    };
  }

  async processVideoData(
    videoData: Uint8Array,
    config: VideoConfig
  ): Promise<{ frames: FrameMetadata[]; newKeyFrames: KeyFrame[] }> {
    if (!this.initialized) {
      throw new Error('FrameProcessor not initialized');
    }

    const previousKeyFrameCount = this.keyFrames.length;
    let frames: FrameMetadata[];

    if (this.useMockData) {
      frames = await this.generateMockFrames(config);
    } else if (isBrowser()) {
      frames = await this.processWithFFmpegWasm(videoData, config);
    } else {
      frames = await this.processWithSystemFFmpeg(videoData, config);
    }

    const processedFrames = frames.map(f => this.processFrameHash(f, config));
    const newKeyFrames = this.keyFrames.slice(previousKeyFrameCount);

    return { frames: processedFrames, newKeyFrames };
  }

  private async generateMockFrames(config: VideoConfig): Promise<FrameMetadata[]> {
    const frames: FrameMetadata[] = [];
    const frameCount = Math.max(1, Math.floor(Math.random() * 5) + 3);

    for (let i = 0; i < frameCount; i++) {
      const frame = generateMockFrame(this.frameIndex++, config);
      frames.push(frame);
      await new Promise(resolve => setTimeout(resolve, 50));
    }

    console.log(`[FrameProcessor] Generated ${frames.length} mock frames`);
    return frames;
  }

  private async processWithFFmpegWasm(
    videoData: Uint8Array,
    config: VideoConfig
  ): Promise<FrameMetadata[]> {
    const ffmpeg = (this as any).ffmpeg;
    const fetchFile = (this as any).fetchFile;

    if (!ffmpeg) {
      return this.generateMockFrames(config);
    }

    const frames: FrameMetadata[] = [];
    const inputFileName = 'input_video';
    const outputPattern = 'frame_%04d.rgba';

    await ffmpeg.writeFile(inputFileName, new Uint8Array(videoData));

    const ffmpegArgs = [
      '-i', inputFileName,
      '-vf', `fps=${config.frameRate},scale=${config.outputWidth}:${config.outputHeight}`,
      '-f', 'rawvideo',
      '-pix_fmt', 'rgba',
      outputPattern,
    ];

    await ffmpeg.exec(ffmpegArgs);

    const outputFiles = await ffmpeg.listDir('.');
    const frameFiles = outputFiles
      .filter((f: any) => f.name.startsWith('frame_') && f.name.endsWith('.rgba'))
      .sort((a: any, b: any) => a.name.localeCompare(b.name));

    for (const file of frameFiles) {
      const pixelData = await ffmpeg.readFile(file.name) as Uint8Array;

      const { histogram, avgLuminance } = calculateLuminanceHistogram(
        pixelData,
        config.outputWidth,
        config.outputHeight
      );

      const frameMetadata: FrameMetadata = {
        frameIndex: this.frameIndex++,
        timestamp: this.frameIndex / config.frameRate,
        width: config.outputWidth,
        height: config.outputHeight,
        luminanceHistogram: histogram,
        avgLuminance,
        pixelData: config.sendPixelData ? pixelData : undefined,
      };

      frames.push(frameMetadata);
      await ffmpeg.deleteFile(file.name);
    }

    await ffmpeg.deleteFile(inputFileName);

    return frames;
  }

  private async processWithSystemFFmpeg(
    videoData: Uint8Array,
    config: VideoConfig
  ): Promise<FrameMetadata[]> {
    const frames: FrameMetadata[] = [];

    try {
      const inputFile = path.join(this.tempDir, `input_${Date.now()}.webm`);
      const outputPattern = path.join(this.tempDir, `frame_%04d.rgba`);

      await fs.writeFile(inputFile, videoData);

      const args = [
        '-i', inputFile,
        '-vf', `fps=${config.frameRate},scale=${config.outputWidth}:${config.outputHeight}`,
        '-f', 'rawvideo',
        '-pix_fmt', 'rgba',
        outputPattern,
      ];

      await execFileAsync('ffmpeg', args, { timeout: 30000 });

      const files = await fs.readdir(this.tempDir);
      const frameFiles = files
        .filter(f => f.startsWith('frame_') && f.endsWith('.rgba'))
        .sort();

      for (const file of frameFiles) {
        const filePath = path.join(this.tempDir, file);
        const pixelData = new Uint8Array(await fs.readFile(filePath));

        const { histogram, avgLuminance } = calculateLuminanceHistogram(
          pixelData,
          config.outputWidth,
          config.outputHeight
        );

        const frameMetadata: FrameMetadata = {
          frameIndex: this.frameIndex++,
          timestamp: this.frameIndex / config.frameRate,
          width: config.outputWidth,
          height: config.outputHeight,
          luminanceHistogram: histogram,
          avgLuminance,
          pixelData: config.sendPixelData ? pixelData : undefined,
        };

        frames.push(frameMetadata);
        await fs.unlink(filePath);
      }

      await fs.unlink(inputFile);
    } catch (e) {
      console.error('[FrameProcessor] System FFmpeg error:', e);
      console.log('[FrameProcessor] Falling back to mock data');
      return this.generateMockFrames(config);
    }

    return frames;
  }

  async cleanup(): Promise<void> {
    const ffmpeg = (this as any).ffmpeg;
    if (ffmpeg) {
      try {
        const files = await ffmpeg.listDir('.');
        for (const file of files) {
          if (!file.isDir) {
            await ffmpeg.deleteFile(file.name);
          }
        }
      } catch (e) {
        console.error('Cleanup error:', e);
      }
    }

    if (this.tempDir) {
      try {
        await fs.rm(this.tempDir, { recursive: true, force: true });
      } catch (e) {
        console.error('Temp dir cleanup error:', e);
      }
    }
  }
}
