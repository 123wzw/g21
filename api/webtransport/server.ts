import { Http3Server } from '@fails-components/webtransport';
import {
  FrameMetadata,
  WebTransportMessage,
  ControlMessage,
  StatusMessage,
  VideoConfig,
  DEFAULT_VIDEO_CONFIG,
} from '../../shared/types';
import { FrameProcessor } from '../video/frameProcessor';

export class WebTransportServer {
  private server: any = null;
  private port: number;
  private frameProcessor: FrameProcessor;
  private sessions: Map<string, any> = new Map();
  private config: VideoConfig = { ...DEFAULT_VIDEO_CONFIG };
  private isProcessing = false;

  constructor(port = 5000) {
    this.port = port;
    this.frameProcessor = new FrameProcessor();
  }

  async start(): Promise<void> {
    try {
      await this.frameProcessor.init();
      console.log('[WebTransport] FFmpeg initialized');
    } catch (e) {
      console.error('[WebTransport] Failed to initialize FFmpeg:', e);
    }

    this.server = new Http3Server({
      port: this.port,
      host: '0.0.0.0',
      secret: 'my-secret-for-webtransport',
    });

    this.server.on('session', (session: any) => {
      const sessionId = Math.random().toString(36).substring(2, 10);
      this.sessions.set(sessionId, session);

      console.log(`[WebTransport] Session connected: ${sessionId}`);

      this.sendStatus(session, {
        status: 'connected',
        message: 'Connected to video analysis server',
      });

      session.on('datagram', async (datagram: Uint8Array) => {
        try {
          const message = this.parseMessage(datagram);
          await this.handleMessage(session, message, sessionId);
        } catch (e) {
          console.error('[WebTransport] Error handling datagram:', e);
        }
      });

      session.on('stream', (stream: any) => {
        this.handleStream(session, stream, sessionId);
      });

      session.on('close', () => {
        console.log(`[WebTransport] Session closed: ${sessionId}`);
        this.sessions.delete(sessionId);
      });
    });

    await this.server.start();
    console.log(`[WebTransport] Server listening on port ${this.port}`);
  }

  private parseMessage(data: Uint8Array): WebTransportMessage {
    const decoder = new TextDecoder();
    const json = decoder.decode(data);
    return JSON.parse(json);
  }

  private encodeMessage<T>(message: WebTransportMessage<T>): Uint8Array {
    const encoder = new TextEncoder();
    return encoder.encode(JSON.stringify(message));
  }

  private async handleMessage(
    session: any,
    message: WebTransportMessage,
    sessionId: string
  ): Promise<void> {
    switch (message.type) {
      case 'control':
        await this.handleControl(session, message.data as ControlMessage);
        break;
      case 'marker':
        console.log(`[WebTransport] Received marker from ${sessionId}:`, message.data);
        break;
    }
  }

  private async handleControl(
    session: any,
    control: ControlMessage
  ): Promise<void> {
    console.log('[WebTransport] Control message:', control.action);

    switch (control.action) {
      case 'start':
        this.isProcessing = true;
        this.sendStatus(session, {
          status: 'processing',
          message: 'Processing started',
        });
        break;
      case 'pause':
        this.isProcessing = false;
        this.sendStatus(session, {
          status: 'connected',
          message: 'Processing paused',
        });
        break;
      case 'stop':
        this.isProcessing = false;
        this.frameProcessor.resetFrameIndex();
        this.sendStatus(session, {
          status: 'connected',
          message: 'Processing stopped',
        });
        break;
      case 'config':
        if (control.payload) {
          this.config = { ...this.config, ...control.payload } as VideoConfig;
          this.sendStatus(session, {
            status: 'connected',
            message: 'Configuration updated',
          });
        }
        break;
    }
  }

  private async handleStream(
    session: any,
    stream: any,
    sessionId: string
  ): Promise<void> {
    try {
      const chunks: Uint8Array[] = [];
      for await (const chunk of stream.readable) {
        chunks.push(chunk);
      }

      if (chunks.length === 0) return;

      const totalLength = chunks.reduce((sum, c) => sum + c.length, 0);
      const videoData = new Uint8Array(totalLength);
      let offset = 0;
      for (const chunk of chunks) {
        videoData.set(chunk, offset);
        offset += chunk.length;
      }

      if (!this.isProcessing) return;

      console.log(`[WebTransport] Processing video data: ${videoData.length} bytes from ${sessionId}`);

      try {
        const frames = await this.frameProcessor.processVideoData(videoData, this.config);
        console.log(`[WebTransport] Extracted ${frames.length} frames`);

        for (const frame of frames) {
          await this.sendFrameMetadata(session, frame);
        }
      } catch (e) {
        console.error('[WebTransport] Error processing video:', e);
        this.sendStatus(session, {
          status: 'error',
          message: 'Failed to process video: ' + (e as Error).message,
        });
      }
    } catch (e) {
      console.error('[WebTransport] Stream error:', e);
    }
  }

  private async sendFrameMetadata(
    session: any,
    metadata: FrameMetadata
  ): Promise<void> {
    try {
      const message: WebTransportMessage<FrameMetadata> = {
        type: 'frame',
        data: metadata,
        timestamp: Date.now(),
      };

      const encoded = this.encodeMessage(message);

      const writer = session.datagrams.writable.getWriter();
      await writer.write(encoded);
      writer.releaseLock();
    } catch (e) {
      console.error('[WebTransport] Error sending frame:', e);
    }
  }

  private sendStatus(session: any, status: StatusMessage): void {
    try {
      const message: WebTransportMessage<StatusMessage> = {
        type: 'status',
        data: status,
        timestamp: Date.now(),
      };

      const encoded = this.encodeMessage(message);

      session.datagrams.writable.getWriter().write(encoded).then(() => {
        session.datagrams.writable.getWriter().releaseLock();
      }).catch(() => {});
    } catch (e) {
      console.error('[WebTransport] Error sending status:', e);
    }
  }

  async stop(): Promise<void> {
    if (this.server) {
      await this.server.close();
      this.server = null;
    }

    for (const session of this.sessions.values()) {
      try {
        await session.close();
      } catch (e) {}
    }
    this.sessions.clear();

    await this.frameProcessor.cleanup();
    console.log('[WebTransport] Server stopped');
  }

  getSessionCount(): number {
    return this.sessions.size;
  }

  getConfig(): VideoConfig {
    return { ...this.config };
  }
}
