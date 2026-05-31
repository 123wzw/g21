import { useState, useCallback, useEffect } from 'react';
import { Video, Activity, Github } from 'lucide-react';
import { useVideoStore } from '../store/useVideoStore';
import { useVideoTransport } from '../hooks/useVideoTransport';
import { StatusBar } from '../components/StatusBar';
import { VideoSourceSelector } from '../components/VideoSourceSelector';
import { FrameCanvas } from '../components/FrameCanvas';
import { HistogramChart } from '../components/HistogramChart';
import { FrameMetadataPanel } from '../components/FrameMetadataPanel';
import { MarkerPanel } from '../components/MarkerPanel';
import { ControlPanel } from '../components/ControlPanel';
import { KeyFrameList } from '../components/KeyFrameList';

const DEFAULT_WT_URL = 'ws://localhost:3001/ws';

export default function Home() {
  const [serverUrl, setServerUrl] = useState(DEFAULT_WT_URL);
  const [isProcessing, setIsProcessing] = useState(false);

  const {
    connectionStatus,
    statusMessage,
    currentFrame,
    markers,
    fps,
    latency,
    frames,
    keyFrameCount,
    videoConfig,
  } = useVideoStore();

  const {
    connect,
    disconnect,
    sendVideoData,
    sendControlMessage,
    isConnected,
    transportType,
  } = useVideoTransport();

  useEffect(() => {
    setIsProcessing(connectionStatus === 'processing');
  }, [connectionStatus]);

  const handleConnect = useCallback(() => {
    connect(serverUrl);
  }, [connect, serverUrl]);

  const handleDisconnect = useCallback(() => {
    disconnect();
  }, [disconnect]);

  const handleVideoData = useCallback(async (data: Uint8Array) => {
    if (isConnected) {
      await sendVideoData(data);
    }
  }, [isConnected, sendVideoData]);

  const handleSendControl = useCallback((message: any) => {
    sendControlMessage(message);
    if (message.action === 'start') {
      setIsProcessing(true);
    } else if (message.action === 'pause' || message.action === 'stop') {
      setIsProcessing(false);
    }
  }, [sendControlMessage]);

  const checkWebTransportSupport = () => {
    return 'WebTransport' in window;
  };

  if (!checkWebTransportSupport()) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <Video size={40} className="text-red-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-3">
            浏览器不支持 WebTransport
          </h1>
          <p className="text-slate-400 mb-6">
            请使用支持 WebTransport 的浏览器（如 Chrome 97+、Edge 97+）访问此应用。
          </p>
          <div className="p-4 bg-slate-800 rounded-lg border border-slate-700">
            <p className="text-sm text-slate-500">
              请确保启用了以下特性：
            </p>
            <ul className="text-sm text-slate-400 mt-2 space-y-1 text-left">
              <li>• WebTransport API</li>
              <li>• HTTP/3 支持</li>
              <li>• 允许访问摄像头（如需使用摄像头采集）</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col">
      <StatusBar
        connectionStatus={connectionStatus}
        statusMessage={statusMessage}
        fps={fps}
        latency={latency}
        frameCount={frames.length}
        keyFrameCount={keyFrameCount}
      />

      <header className="px-6 py-4 border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Activity size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">实时视频分析工具</h1>
              <p className="text-xs text-slate-500">
                WebTransport · FFmpeg.wasm · 实时帧分析
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-slate-800 rounded-lg">
              <span className="text-xs text-slate-500">传输协议:</span>
              <span className="text-xs font-mono text-cyan-400">
                {transportType === 'webtransport' ? 'WebTransport (HTTP/3)' :
                 transportType === 'websocket' ? 'WebSocket (HTTP/1.1)' : '未连接'}
              </span>
            </div>
            <a
              href="https://github.com/ffmpegwasm/ffmpeg.wasm"
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 hover:bg-slate-800 rounded-lg transition-colors text-slate-400 hover:text-white"
              title="FFmpeg.wasm"
            >
              <Github size={20} />
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        <aside className="w-full lg:w-80 bg-slate-900/50 border-r border-slate-800 p-4 space-y-6 overflow-y-auto">
          <VideoSourceSelector
            onVideoData={handleVideoData}
            isProcessing={isProcessing}
            disabled={!isConnected}
          />
          <div className="border-t border-slate-800 pt-4">
            <ControlPanel
              isConnected={isConnected}
              isProcessing={isProcessing}
              onConnect={handleConnect}
              onDisconnect={handleDisconnect}
              onSendControl={handleSendControl}
              serverUrl={serverUrl}
              onServerUrlChange={setServerUrl}
            />
          </div>
        </aside>

        <section className="flex-1 p-6 overflow-y-auto">
          <div className="max-w-5xl mx-auto space-y-6">
            <FrameCanvas
              frame={currentFrame}
              markers={markers}
              width={videoConfig.outputWidth}
              height={videoConfig.outputHeight}
            />

            <HistogramChart
              data={currentFrame?.luminanceHistogram || null}
              width={videoConfig.outputWidth}
              height={140}
            />
          </div>
        </section>

        <aside className="w-full lg:w-80 bg-slate-900/50 border-l border-slate-800 p-4 space-y-6 overflow-y-auto">
          <FrameMetadataPanel frame={currentFrame} />
          <div className="border-t border-slate-800 pt-4">
            <KeyFrameList />
          </div>
          <div className="border-t border-slate-800 pt-4">
            <MarkerPanel
              markers={markers}
              currentFrameIndex={currentFrame?.frameIndex ?? -1}
            />
          </div>
        </aside>
      </main>

      <footer className="px-6 py-3 border-t border-slate-800 bg-slate-900/50">
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            帧分析服务 · 基于 FFmpeg.wasm 构建
          </span>
          <span>
            使用 WebTransport 双向流式传输
          </span>
        </div>
      </footer>
    </div>
  );
}
