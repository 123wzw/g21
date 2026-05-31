import { useRef, useCallback, useEffect, useState } from 'react';
import {
  FrameMetadata,
  WebTransportMessage,
  ControlMessage,
  StatusMessage,
  VideoConfig,
  KeyFrameMessage,
} from '../../shared/types';
import { useVideoStore } from '../store/useVideoStore';

type TransportType = 'webtransport' | 'websocket' | 'none';

interface UseVideoTransportReturn {
  connect: (url: string, preferWebTransport?: boolean) => Promise<void>;
  disconnect: () => void;
  sendVideoData: (data: Uint8Array) => Promise<void>;
  sendControlMessage: (message: ControlMessage) => Promise<void>;
  isConnected: boolean;
  connectionStatus: string;
  transportType: TransportType;
}

export function useVideoTransport(): UseVideoTransportReturn {
  const transportRef = useRef<any>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const writerRef = useRef<any>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const urlRef = useRef<string>('');
  const autoReconnectRef = useRef(true);
  const isConnectingRef = useRef(false);
  const [transportType, setTransportType] = useState<TransportType>('none');

  const {
    setConnectionStatus,
    setCurrentFrame,
    updateStatus,
    setVideoConfig,
    clearFrames,
    addKeyFrame,
  } = useVideoStore();

  const parseMessage = useCallback((data: string | Uint8Array): WebTransportMessage => {
    if (typeof data === 'string') {
      return JSON.parse(data);
    }
    const decoder = new TextDecoder();
    const json = decoder.decode(data);
    return JSON.parse(json);
  }, []);

  const encodeMessage = useCallback(<T,>(message: WebTransportMessage<T>): Uint8Array => {
    const encoder = new TextEncoder();
    return encoder.encode(JSON.stringify(message));
  }, []);

  const handleIncomingMessage = useCallback((data: string | Uint8Array) => {
    try {
      const message = parseMessage(data);

      switch (message.type) {
        case 'frame': {
          const frameData = message.data as any;
          if (frameData.pixelData && typeof frameData.pixelData === 'string') {
            const binaryString = atob(frameData.pixelData);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
              bytes[i] = binaryString.charCodeAt(i);
            }
            frameData.pixelData = bytes;
          }
          setCurrentFrame(frameData as FrameMetadata);
          break;
        }
        case 'keyframe': {
          const keyFrameData = message.data as KeyFrameMessage;
          addKeyFrame(keyFrameData);
          console.log(`[Transport] Received keyframe #${keyFrameData.keyFrame.frameIndex}, similarity: ${keyFrameData.keyFrame.similarity.toFixed(3)}`);
          break;
        }
        case 'status':
          const status = message.data as StatusMessage;
          if (status.status === 'connected') {
            setConnectionStatus('connected', status.message);
          } else if (status.status === 'processing') {
            setConnectionStatus('processing', status.message);
          } else if (status.status === 'error') {
            setConnectionStatus('error', status.message);
          }
          updateStatus(status);
          break;
      }
    } catch (e) {
      console.error('Error parsing incoming message:', e);
    }
  }, [parseMessage, setCurrentFrame, addKeyFrame, setConnectionStatus, updateStatus]);

  const cleanup = useCallback(() => {
    if (writerRef.current) {
      try {
        writerRef.current.releaseLock();
      } catch (e) {}
      writerRef.current = null;
    }
    transportRef.current = null;
    if (wsRef.current) {
      try {
        wsRef.current.onopen = null;
        wsRef.current.onmessage = null;
        wsRef.current.onclose = null;
        wsRef.current.onerror = null;
        wsRef.current.close();
      } catch (e) {}
      wsRef.current = null;
    }
  }, []);

  const connectWebSocket = useCallback((url: string) => {
    if (isConnectingRef.current) return false;
    isConnectingRef.current = true;

    const wsUrl = url.replace('https://', 'ws://').replace('http://', 'ws://').replace('/webtransport', '/ws');

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        isConnectingRef.current = false;
        console.log('WebSocket connected');
        setTransportType('websocket');
        setConnectionStatus('connected', 'Connected via WebSocket');
        writerRef.current = {
          write: (data: any) => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(data);
            }
          },
          releaseLock: () => {},
        };
      };

      ws.onmessage = (event) => {
        handleIncomingMessage(event.data);
      };

      ws.onclose = () => {
        isConnectingRef.current = false;
        console.log('WebSocket closed');
        setTransportType('none');
        setConnectionStatus('disconnected', 'Disconnected from server');
        cleanup();
        if (autoReconnectRef.current) {
          if (reconnectTimerRef.current) {
            clearTimeout(reconnectTimerRef.current);
          }
          reconnectTimerRef.current = setTimeout(() => {
            if (urlRef.current) {
              connectWebSocket(urlRef.current);
            }
          }, 3000);
        }
      };

      ws.onerror = (e) => {
        isConnectingRef.current = false;
        console.error('WebSocket error:', e);
        setConnectionStatus('error', 'WebSocket connection error');
      };

      return true;
    } catch (e) {
      isConnectingRef.current = false;
      console.error('Failed to create WebSocket:', e);
      return false;
    }
  }, [cleanup, handleIncomingMessage, setConnectionStatus]);

  const connectWebTransport = useCallback(async (url: string): Promise<boolean> => {
    if (isConnectingRef.current) return false;
    isConnectingRef.current = true;

    if (!('WebTransport' in window)) {
      console.log('WebTransport not supported, falling back to WebSocket');
      isConnectingRef.current = false;
      return false;
    }

    try {
      const transport = new (window as any).WebTransport(url, {
        serverCertificateHashes: [],
      });

      transportRef.current = transport;

      await transport.ready;
      isConnectingRef.current = false;
      console.log('WebTransport connected');
      setTransportType('webtransport');
      setConnectionStatus('connected', 'Connected via WebTransport');

      const datagramWriter = transport.datagrams.writable.getWriter();
      writerRef.current = datagramWriter;

      const datagramReader = transport.datagrams.readable.getReader();
      let readerActive = true;

      (async () => {
        while (readerActive && transportRef.current) {
          try {
            const { value, done } = await datagramReader.read();
            if (done) break;
            handleIncomingMessage(value);
          } catch (e) {
            if (readerActive) {
              console.error('WebTransport reader error:', e);
            }
            break;
          }
        }
      })();

      transport.closed.then(() => {
        readerActive = false;
        isConnectingRef.current = false;
        console.log('WebTransport closed');
        setTransportType('none');
        setConnectionStatus('disconnected', 'Disconnected from server');
        cleanup();
        if (autoReconnectRef.current) {
          if (reconnectTimerRef.current) {
            clearTimeout(reconnectTimerRef.current);
          }
          reconnectTimerRef.current = setTimeout(() => {
            if (urlRef.current) {
              connectWebTransport(urlRef.current);
            }
          }, 3000);
        }
      }).catch((e: Error) => {
        readerActive = false;
        isConnectingRef.current = false;
        console.error('WebTransport close error:', e);
        setTransportType('none');
        setConnectionStatus('error', 'Connection error: ' + e.message);
      });

      return true;
    } catch (e) {
      isConnectingRef.current = false;
      console.error('Failed to create WebTransport, falling back to WebSocket:', e);
      return false;
    }
  }, [cleanup, handleIncomingMessage, setConnectionStatus]);

  const connect = useCallback(async (url: string, preferWebTransport = true) => {
    if (transportRef.current || wsRef.current) {
      autoReconnectRef.current = false;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      await new Promise<void>((resolve) => {
        if (wsRef.current) {
          wsRef.current.onclose = () => resolve();
          wsRef.current.close();
        } else if (transportRef.current) {
          transportRef.current.close().then(() => resolve());
        } else {
          resolve();
        }
      });
      cleanup();
    }

    urlRef.current = url;
    autoReconnectRef.current = true;
    clearFrames();
    setConnectionStatus('connecting', 'Connecting to server...');

    let connected = false;

    if (preferWebTransport) {
      connected = await connectWebTransport(url);
    }

    if (!connected) {
      connected = connectWebSocket(url);
    }

    if (!connected) {
      setConnectionStatus('error', 'Failed to connect using any transport');
    }
  }, [cleanup, clearFrames, connectWebTransport, connectWebSocket, setConnectionStatus]);

  const disconnect = useCallback(() => {
    autoReconnectRef.current = false;
    
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    if (transportRef.current) {
      try {
        transportRef.current.close();
      } catch (e) {
        console.error('Error closing WebTransport:', e);
      }
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch (e) {
        console.error('Error closing WebSocket:', e);
      }
    }

    cleanup();
    setTransportType('none');
    setConnectionStatus('disconnected', 'Disconnected from server');
  }, [cleanup, setConnectionStatus]);

  const sendVideoData = useCallback(async (data: Uint8Array) => {
    if (!writerRef.current && !(wsRef.current && wsRef.current.readyState === WebSocket.OPEN)) {
      return;
    }

    try {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        const binaryData = new Uint8Array(data.length + 1);
        binaryData[0] = 0x00;
        binaryData.set(data, 1);
        wsRef.current.send(binaryData);
      } else if (transportRef.current) {
        const stream = await transportRef.current.createBidirectionalStream();
        const writer = stream.writable.getWriter();
        await writer.write(data);
        await writer.close();
      }
    } catch (e) {
      console.error('Error sending video data:', e);
    }
  }, []);

  const sendControlMessage = useCallback(async (message: ControlMessage) => {
    if (!writerRef.current && !(wsRef.current && wsRef.current.readyState === WebSocket.OPEN)) {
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

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(encoded);
      } else if (writerRef.current) {
        await writerRef.current.write(encoded);
      }
    } catch (e) {
      console.error('Error sending control message:', e);
    }
  }, [encodeMessage, setVideoConfig]);

  useEffect(() => {
    return () => {
      autoReconnectRef.current = false;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch (e) {}
      }
      cleanup();
    };
  }, [cleanup]);

  const connectionStatus = useVideoStore((state) => state.connectionStatus);

  return {
    connect,
    disconnect,
    sendVideoData,
    sendControlMessage,
    isConnected: connectionStatus === 'connected' || connectionStatus === 'processing',
    connectionStatus,
    transportType,
  };
}
