declare module '@fails-components/webtransport' {
  export interface WebTransportServerOptions {
    port: number;
    host?: string;
    secret: string;
    cert?: string;
    key?: string;
  }

  export interface WebTransportSession {
    datagrams: {
      readable: ReadableStream<Uint8Array>;
      writable: WritableStream<Uint8Array>;
    };
    incomingUnidirectionalStreams: ReadableStream<any>;
    incomingBidirectionalStreams: ReadableStream<any>;
    close: () => Promise<void>;
    on: (event: string, handler: (...args: any[]) => void) => void;
    createBidirectionalStream: () => Promise<{
      readable: ReadableStream<Uint8Array>;
      writable: WritableStream<Uint8Array>;
    }>;
  }

  export class Http3Server {
    constructor(options: WebTransportServerOptions);
    on: (event: 'session', handler: (session: WebTransportSession) => void) => void;
    close: () => Promise<void>;
    start: () => Promise<void>;
  }

  export class HttpServer {
    constructor(options: WebTransportServerOptions);
    on: (event: 'session', handler: (session: WebTransportSession) => void) => void;
    close: () => Promise<void>;
    start: () => Promise<void>;
  }
}
