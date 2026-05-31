import { useRef, useCallback, useEffect } from 'react';
import {
  FrameMetadata,
  WebTransportMessage,
  ControlMessage,
  StatusMessage,
  VideoConfig,
} from '../../shared/types';
import { useVideoStore } from '../store/useVideoStore';

interface UseWebTransportReturn {
  connect: (url: string) => Promise<void>;
  disconnect: () => void;
  sendVideoData: (data: Uint8Array) => Promise<void>;
  sendControlMessage: (message: ControlMessage) => Promise<void>;
  isConnected: boolean;
  connectionStatus: string;
}

export function useWebTransport(): UseWebTransportReturn {
  const transportRef = useRef<any>(null);
  const writerRef = useRef<any>(null);
  const streamWriterRef = useRef<any>(null);
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const urlRef = useRef<string>('');

  const {
    setConnectionStatus,
    setCurrentFrame,
    updateStatus,
    setVideoConfig,
  } = useVideoStore();

  const parseMessage = useCallback((data: Uint8Array): WebTransportMessage => {
    const decoder = new TextDecoder();
    const json = decoder.decode(data);
    return JSON.parse(json);
  }, []);

  const encodeMessage = useCallback(<T,>(message: WebTransportMessage<T>): Uint8Array => {
    const encoder = new TextEncoder();
    return encoder.encode(JSON.stringify(message));
  }, []);

  const handleIncomingDatagram = useCallback(async (reader: any) => {
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        try {
          const message = parseMessage(value);

          switch (message.type) {
            case 'frame':
              setCurrentFrame(message.data as FrameMetadata);
              break;
            case 'status':
              const status = message.data as StatusMessage;
              if (status.status === 'connected') {
                setConnectionStatus('connected', status.message);
              } else if (status.status === 'processing') {
                setConnectionStatus('processing', status.message);
              }
              updateStatus(status);
              break;
          }
        } catch (e) {
          console.error('Error parsing incoming message:', e);
        }
      }
    } catch (e) {
      console.error('Datagram reader error:', e);
    }
  }, [parseMessage, setCurrentFrame, setConnectionStatus, updateStatus]);

  const handleIncomingStreams = useCallback(async (incomingStreams: any) => {
    try {
      const reader = incomingStreams.getReader();
      while (true) {
        const { value: stream, done } = await reader.read();
        if (done) break;

        console.log('Received incoming stream');
      }
    } catch (e) {
      console.error('Incoming streams error:', e);
    }
  }, []);

  const connect = useCallback(async (url: string) => {
    if (transportRef.current) {
      await disconnect();
    }

    urlRef.current = url;
    setConnectionStatus('connecting', 'Connecting to server...');

    try {
      const transport = new (window as any).WebTransport(url, {
        serverCertificateHashes: [],
      });

      transportRef.current = transport;

      transport.ready.then(() => {
        console.log('WebTransport connected');
        setConnectionStatus('connected', 'Connected to server');

        const datagramWriter = transport.datagrams.writable.getWriter();
        writerRef.current = datagramWriter;

        const datagramReader = transport.datagrams.readable.getReader();
        handleIncomingDatagram(datagramReader);

        handleIncomingStreams(transport.incomingUnidirectionalStreams);
      }).catch((e: Error) => {
        console.error('WebTransport ready error:', e);
        setConnectionStatus('error', 'Connection failed: ' + e.message);
      });

      transport.closed.then(() => {
        console.log('WebTransport closed');
        setConnectionStatus('disconnected', 'Disconnected from server');
        cleanup();
      }).catch((e: Error) => {
        console.error('WebTransport close error:', e);
        setConnectionStatus('error', 'Connection error: ' + e.message);
      });

    } catch (e) {
      console.error('Failed to create WebTransport:', e);
      setConnectionStatus('error', 'Failed to connect: ' + (e as Error).message);
      scheduleReconnect();
    }
  }, [setConnectionStatus, handleIncomingDatagram, handleIncomingStreams]);

  const cleanup = useCallback(() => {
    if (writerRef.current) {
      try {
        writerRef.current.releaseLock();
      } catch (e) {}
      writerRef.current = null;
    }
    if (streamWriterRef.current) {
      try {
        streamWriterRef.current.releaseLock();
      } catch (e) {}
      streamWriterRef.current = null;
    }
    transportRef.current = null;
  }, []);

  const scheduleReconnect = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
    }
    reconnectTimerRef.current = setTimeout(() => {
      if (urlRef.current) {
        connect(urlRef.current);
      }
    }, 3000);
  }, [connect]);

  const disconnect = useCallback(async () => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    if (transportRef.current) {
      try {
        await transportRef.current.close();
      } catch (e) {
        console.error('Error closing transport:', e);
      }
    }
    cleanup();
    setConnectionStatus('disconnected', 'Disconnected from server');
  }, [cleanup, setConnectionStatus]);

  const sendVideoData = useCallback(async (data: Uint8Array) => {
    if (!transportRef.current || !writerRef.current) {
      console.warn('WebTransport not connected');
      return;
    }

    try {
      const stream = await transportRef.current.createBidirectionalStream();
      const writer = stream.writable.getWriter();
      await writer.write(data);
      await writer.close();
    } catch (e) {
      console.error('Error sending video data:', e);
    }
  }, []);

  const sendControlMessage = useCallback(async (message: ControlMessage) => {
    if (!writerRef.current) {
      console.warn('WebTransport not connected');
      return;
    }

    try {
      const wtMessage: WebTransportMessage<ControlMessage> = {
        type: 'control',
        data: message,
        timestamp: Date.now(),
      };

      if (message.action === 'config' && message.payload) {
        setVideoConfig(message.payload as Partial<VideoConfig>);
      }

      const encoded = encodeMessage(wtMessage);
      await writerRef.current.write(encoded);
    } catch (e) {
      console.error('Error sending control message:', e);
    }
  }, [writerRef, encodeMessage, setVideoConfig]);

  useEffect(() => {
    return () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      disconnect();
    };
  }, [disconnect]);

  const connectionStatus = useVideoStore((state) => state.connectionStatus);

  return {
    connect,
    disconnect,
    sendVideoData,
    sendControlMessage,
    isConnected: connectionStatus === 'connected' || connectionStatus === 'processing',
    connectionStatus,
  };
}
