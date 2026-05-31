import { Play, Pause, Square, Settings, Link, Link2Off, Zap } from 'lucide-react';
import { VideoConfig, DEFAULT_VIDEO_CONFIG, HashAlgorithm } from '../../shared/types';
import { useVideoStore } from '../store/useVideoStore';
import { ControlMessage } from '../../shared/types';

interface ControlPanelProps {
  isConnected: boolean;
  isProcessing: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onSendControl: (message: ControlMessage) => void;
  serverUrl: string;
  onServerUrlChange: (url: string) => void;
}

export function ControlPanel({
  isConnected,
  isProcessing,
  onConnect,
  onDisconnect,
  onSendControl,
  serverUrl,
  onServerUrlChange,
}: ControlPanelProps) {
  const { videoConfig, setVideoConfig } = useVideoStore();

  const handleStart = () => {
    onSendControl({ action: 'start' });
  };

  const handlePause = () => {
    onSendControl({ action: 'pause' });
  };

  const handleStop = () => {
    onSendControl({ action: 'stop' });
  };

  const handleConfigChange = (key: keyof VideoConfig, value: number | boolean | string) => {
    const newConfig = { ...videoConfig, [key]: value };
    setVideoConfig({ [key]: value } as Partial<VideoConfig>);
    onSendControl({
      action: 'config',
      payload: newConfig,
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <h3 className="text-sm font-medium text-slate-300">服务器连接</h3>

        <div className="flex gap-2">
          <input
            type="text"
            value={serverUrl}
            onChange={(e) => onServerUrlChange(e.target.value)}
            placeholder="WebTransport URL"
            disabled={isConnected}
            className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 disabled:opacity-50 font-mono"
          />
          {!isConnected ? (
            <button
              onClick={onConnect}
              className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 rounded-lg transition-colors text-white font-medium flex items-center gap-2"
            >
              <Link size={16} />
              连接
            </button>
          ) : (
            <button
              onClick={onDisconnect}
              className="px-4 py-2 bg-red-600 hover:bg-red-500 rounded-lg transition-colors text-white font-medium flex items-center gap-2"
            >
              <Link2Off size={16} />
              断开
            </button>
          )}
        </div>
      </div>

      <div className="border-t border-slate-700 pt-4">
        <div className="flex items-center gap-2 mb-3">
          <Settings size={16} className="text-slate-400" />
          <h3 className="text-sm font-medium text-slate-300">处理控制</h3>
        </div>

        <div className="flex gap-2 mb-4">
          <button
            onClick={handleStart}
            disabled={!isConnected || isProcessing}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors text-white font-medium"
          >
            <Play size={16} />
            开始
          </button>
          <button
            onClick={handlePause}
            disabled={!isConnected || !isProcessing}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-yellow-600 hover:bg-yellow-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors text-white font-medium"
          >
            <Pause size={16} />
            暂停
          </button>
          <button
            onClick={handleStop}
            disabled={!isConnected}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors text-white font-medium"
          >
            <Square size={16} />
            停止
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-xs text-slate-500 mb-1 flex justify-between">
              <span>抽帧频率 (FPS)</span>
              <span className="text-cyan-400 font-mono">{videoConfig.frameRate}</span>
            </label>
            <input
              type="range"
              min="1"
              max="30"
              value={videoConfig.frameRate}
              onChange={(e) => handleConfigChange('frameRate', parseInt(e.target.value))}
              disabled={!isConnected}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500 disabled:opacity-50"
            />
            <div className="flex justify-between text-[10px] text-slate-600 mt-1">
              <span>1</span>
              <span>15</span>
              <span>30</span>
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-500 mb-1 flex justify-between">
              <span>输出宽度</span>
              <span className="text-cyan-400 font-mono">{videoConfig.outputWidth}px</span>
            </label>
            <input
              type="range"
              min="320"
              max="1280"
              step="160"
              value={videoConfig.outputWidth}
              onChange={(e) => handleConfigChange('outputWidth', parseInt(e.target.value))}
              disabled={!isConnected}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500 disabled:opacity-50"
            />
          </div>

          <div>
            <label className="text-xs text-slate-500 mb-1 flex justify-between">
              <span>输出高度</span>
              <span className="text-cyan-400 font-mono">{videoConfig.outputHeight}px</span>
            </label>
            <input
              type="range"
              min="240"
              max="960"
              step="120"
              value={videoConfig.outputHeight}
              onChange={(e) => handleConfigChange('outputHeight', parseInt(e.target.value))}
              disabled={!isConnected}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500 disabled:opacity-50"
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="text-xs text-slate-500">传输像素数据</label>
            <button
              onClick={() => handleConfigChange('sendPixelData', !videoConfig.sendPixelData)}
              disabled={!isConnected}
              className={`relative w-12 h-6 rounded-full transition-colors ${
                videoConfig.sendPixelData ? 'bg-cyan-500' : 'bg-slate-700'
              } disabled:opacity-50`}
            >
              <span
                className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                  videoConfig.sendPixelData ? 'translate-x-6' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <div className="border-t border-slate-700 pt-4 mt-4">
            <div className="flex items-center gap-2 mb-3">
              <Zap size={16} className="text-amber-400" />
              <h3 className="text-sm font-medium text-slate-300">关键帧检测</h3>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs text-slate-500">启用检测</label>
                <button
                  onClick={() => handleConfigChange('enableKeyFrameDetection', !videoConfig.enableKeyFrameDetection)}
                  disabled={!isConnected}
                  className={`relative w-12 h-6 rounded-full transition-colors ${
                    videoConfig.enableKeyFrameDetection ? 'bg-amber-500' : 'bg-slate-700'
                  } disabled:opacity-50`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                      videoConfig.enableKeyFrameDetection ? 'translate-x-6' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              <div>
                <label className="text-xs text-slate-500 mb-1 flex justify-between">
                  <span>差异度阈值</span>
                  <span className="text-amber-400 font-mono">{(videoConfig.keyFrameThreshold * 100).toFixed(0)}%</span>
                </label>
                <input
                  type="range"
                  min="50"
                  max="99"
                  value={videoConfig.keyFrameThreshold * 100}
                  onChange={(e) => handleConfigChange('keyFrameThreshold', parseInt(e.target.value) / 100)}
                  disabled={!isConnected || !videoConfig.enableKeyFrameDetection}
                  className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500 disabled:opacity-50"
                />
                <div className="flex justify-between text-[10px] text-slate-600 mt-1">
                  <span>敏感 50%</span>
                  <span>默认 85%</span>
                  <span>严格 99%</span>
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-500 mb-2 block">哈希算法</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleConfigChange('hashAlgorithm', 'ahash' as HashAlgorithm)}
                    disabled={!isConnected || !videoConfig.enableKeyFrameDetection}
                    className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      videoConfig.hashAlgorithm === 'ahash'
                        ? 'bg-amber-500 text-white'
                        : 'bg-slate-700 text-slate-400 hover:text-white'
                    } disabled:opacity-50`}
                  >
                    aHash
                  </button>
                  <button
                    onClick={() => handleConfigChange('hashAlgorithm', 'dhash' as HashAlgorithm)}
                    disabled={!isConnected || !videoConfig.enableKeyFrameDetection}
                    className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      videoConfig.hashAlgorithm === 'dhash'
                        ? 'bg-amber-500 text-white'
                        : 'bg-slate-700 text-slate-400 hover:text-white'
                    } disabled:opacity-50`}
                  >
                    dHash
                  </button>
                </div>
                <p className="text-[10px] text-slate-600 mt-1">
                  aHash: 平均哈希 | dHash: 差异哈希
                </p>
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              setVideoConfig(DEFAULT_VIDEO_CONFIG);
              onSendControl({
                action: 'config',
                payload: DEFAULT_VIDEO_CONFIG,
              });
            }}
            disabled={!isConnected}
            className="w-full mt-4 px-3 py-2 text-xs text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors disabled:opacity-50"
          >
            重置为默认配置
          </button>
        </div>
      </div>
    </div>
  );
}
