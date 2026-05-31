import { WebSocketServer, WebSocket } from 'ws';
import { Server as HttpServer } from 'http';
import {
  FrameMetadata,
  WebTransportMessage,
  ControlMessage,
  StatusMessage,
  VideoConfig,
  DEFAULT_VIDEO_CONFIG,
  KeyFrame,
  KeyFrameMessage,
} from '../../shared/types';
import { FrameProcessor } from '../video/frameProcessor';

interface ClientSession {
  id: string;
  ws: WebSocket;
  processor: FrameProcessor;
  config: VideoConfig;
  isProcessing: boolean;
}

export class WebSocketVideoServer {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, ClientSession> = new Map();
  private globalProcessor: FrameProcessor;

  constructor() {
    this.globalProcessor = new FrameProcessor();
  }

  async attach(server: HttpServer): Promise<void> {
    try {
      await this.globalProcessor.init();
      console.log('[WebSocket] Global FFmpeg initialized');
    } catch (e) {
      console.error('[WebSocket] Failed to initialize global FFmpeg:', e);
    }

    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws: WebSocket) => {
      const clientId = Math.random().toString(36).substring(2, 10);
      const clientProcessor = new FrameProcessor();
      
      const session: ClientSession = {
        id: clientId,
        ws,
        processor: clientProcessor,
        config: { ...DEFAULT_VIDEO_CONFIG },
        isProcessing: false,
      };

      this.clients.set(clientId, session);

      console.log(`[WebSocket] Client connected: ${clientId}, total: ${this.clients.size}`);

      clientProcessor.init().then(() => {
        this.sendStatus(ws, {
          status: 'connected',
          message: `Connected to video analysis server (client: ${clientId})`,
        });
      }).catch((e) => {
        console.warn(`[WebSocket] Client ${clientId} FFmpeg init failed, using shared processor:`, e);
        this.sendStatus(ws, {
          status: 'connected',
          message: 'Connected (using shared processing)',
        });
      });

      ws.on('message', async (data: Buffer) => {
        const session = this.clients.get(clientId);
        if (!session) return;

        try {
          if (Buffer.isBuffer(data)) {
            const isBinary = data[0] === 0x00;

            if (isBinary) {
              const videoData = new Uint8Array(data.slice(1));
              await this.handleVideoData(session, videoData);
            } else {
              const message: WebTransportMessage = JSON.parse(data.toString());
              await this.handleMessage(session, message);
            }
          }
        } catch (e) {
          console.error(`[WebSocket] Error handling message from ${clientId}:`, e);
        }
      });

      ws.on('close', () => {
        console.log(`[WebSocket] Client disconnected: ${clientId}`);
        this.cleanupClient(clientId);
      });

      ws.on('error', (e) => {
        console.error(`[WebSocket] Client error: ${clientId}`, e);
      });
    });

    console.log('[WebSocket] Server attached to HTTP server');
  }

  private async cleanupClient(clientId: string): Promise<void> {
    const session = this.clients.get(clientId);
    if (session) {
      try {
        await session.processor.cleanup();
      } catch (e) {
        console.error(`[WebSocket] Error cleaning up client ${clientId}:`, e);
      }
      this.clients.delete(clientId);
    }
    console.log(`[WebSocket] Client ${clientId} cleaned up, remaining: ${this.clients.size}`);
  }

  private async handleMessage(
    session: ClientSession,
    message: WebTransportMessage
  ): Promise<void> {
    switch (message.type) {
      case 'control':
        await this.handleControl(session, message.data as ControlMessage);
        break;
      case 'marker':
        console.log(`[WebSocket] Received marker from ${session.id}:`, message.data);
        break;
    }
  }

  private async handleControl(
    session: ClientSession,
    control: ControlMessage
  ): Promise<void> {
    console.log(`[WebSocket] Client ${session.id} control: ${control.action}`);

    switch (control.action) {
      case 'start':
        session.isProcessing = true;
        session.processor.resetFrameIndex();
        this.sendStatus(session.ws, {
          status: 'processing',
          message: 'Processing started',
        });
        break;
      case 'pause':
        session.isProcessing = false;
        this.sendStatus(session.ws, {
          status: 'connected',
          message: 'Processing paused',
        });
        break;
      case 'stop':
        session.isProcessing = false;
        session.processor.resetFrameIndex();
        this.sendStatus(session.ws, {
          status: 'connected',
          message: 'Processing stopped',
        });
        break;
      case 'config':
        if (control.payload) {
          session.config = { ...session.config, ...control.payload } as VideoConfig;
          this.sendStatus(session.ws, {
            status: 'connected',
            message: 'Configuration updated',
          });
        }
        break;
    }
  }

  private async handleVideoData(
    session: ClientSession,
    videoData: Uint8Array
  ): Promise<void> {
    if (!session.isProcessing) return;
    if (session.ws.readyState !== WebSocket.OPEN) return;

    console.log(`[WebSocket] Client ${session.id}: processing ${videoData.length} bytes`);

    try {
      const result = await session.processor.processVideoData(videoData, session.config);
      console.log(`[WebSocket] Client ${session.id}: extracted ${result.frames.length} frames, ${result.newKeyFrames.length} new keyframes`);

      for (const frame of result.frames) {
        if (session.ws.readyState === WebSocket.OPEN) {
          await this.sendFrameMetadata(session.ws, frame);
        }
      }

      for (const keyFrame of result.newKeyFrames) {
        if (session.ws.readyState === WebSocket.OPEN) {
          await this.sendKeyFrameNotification(session.ws, keyFrame, session.processor.getKeyFrames().length);
        }
      }

      if (result.newKeyFrames.length > 0 && session.ws.readyState === WebSocket.OPEN) {
        this.sendStatus(session.ws, {
          status: 'processing',
          keyFrameCount: session.processor.getKeyFrames().length,
        });
      }
    } catch (e) {
      console.error(`[WebSocket] Error processing video for ${session.id}:`, e);
      if (session.ws.readyState === WebSocket.OPEN) {
        this.sendStatus(session.ws, {
          status: 'error',
          message: 'Failed to process video: ' + (e as Error).message,
        });
      }
    }
  }

  private async sendFrameMetadata(
    ws: WebSocket,
    metadata: FrameMetadata
  ): Promise<void> {
    if (ws.readyState !== WebSocket.OPEN) return;

    try {
      let pixelDataBase64: string | undefined;
      if (metadata.pixelData) {
        pixelDataBase64 = Buffer.from(metadata.pixelData).toString('base64');
      }

      const dataToSend = {
        ...metadata,
        pixelData: pixelDataBase64,
      };

      const message: WebTransportMessage = {
        type: 'frame',
        data: dataToSend,
        timestamp: Date.now(),
      };

      const json = JSON.stringify(message);
      ws.send(json);
    } catch (e) {
      console.error('[WebSocket] Error sending frame:', e);
    }
  }

  private async sendKeyFrameNotification(
    ws: WebSocket,
    keyFrame: KeyFrame,
    totalKeyFrames: number
  ): Promise<void> {
    if (ws.readyState !== WebSocket.OPEN) return;

    try {
      const message: WebTransportMessage<KeyFrameMessage> = {
        type: 'keyframe',
        data: {
          keyFrame,
          totalKeyFrames,
        },
        timestamp: Date.now(),
      };

      ws.send(JSON.stringify(message));
      console.log(`[WebSocket] Sent keyframe #${keyFrame.frameIndex} notification`);
    } catch (e) {
      console.error('[WebSocket] Error sending keyframe:', e);
    }
  }

  private sendStatus(ws: WebSocket, status: StatusMessage): void {
    if (ws.readyState !== WebSocket.OPEN) return;

    try {
      const message: WebTransportMessage<StatusMessage> = {
        type: 'status',
        data: status,
        timestamp: Date.now(),
      };

      ws.send(JSON.stringify(message));
    } catch (e) {
      console.error('[WebSocket] Error sending status:', e);
    }
  }

  async stop(): Promise<void> {
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }

    for (const clientId of this.clients.keys()) {
      await this.cleanupClient(clientId);
    }
    this.clients.clear();

    await this.globalProcessor.cleanup();
    console.log('[WebSocket] Server stopped');
  }

  getClientCount(): number {
    return this.clients.size;
  }
}
