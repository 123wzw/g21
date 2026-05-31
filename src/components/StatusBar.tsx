import { Wifi, WifiOff, Activity, Clock, Zap, Film } from 'lucide-react';

interface StatusBarProps {
  connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'processing' | 'error';
  statusMessage: string;
  fps: number;
  latency: number;
  frameCount: number;
  keyFrameCount?: number;
}

export function StatusBar({
  connectionStatus,
  statusMessage,
  fps,
  latency,
  frameCount,
  keyFrameCount = 0,
}: StatusBarProps) {
  const getStatusConfig = () => {
    switch (connectionStatus) {
      case 'connected':
        return {
          icon: Wifi,
          color: 'text-green-400',
          bgColor: 'bg-green-500/20',
          borderColor: 'border-green-500/50',
          label: '已连接',
        };
      case 'connecting':
        return {
          icon: Wifi,
          color: 'text-yellow-400',
          bgColor: 'bg-yellow-500/20',
          borderColor: 'border-yellow-500/50',
          label: '连接中...',
        };
      case 'processing':
        return {
          icon: Activity,
          color: 'text-cyan-400',
          bgColor: 'bg-cyan-500/20',
          borderColor: 'border-cyan-500/50',
          label: '处理中',
        };
      case 'error':
        return {
          icon: WifiOff,
          color: 'text-red-400',
          bgColor: 'bg-red-500/20',
          borderColor: 'border-red-500/50',
          label: '连接错误',
        };
      default:
        return {
          icon: WifiOff,
          color: 'text-slate-400',
          bgColor: 'bg-slate-500/20',
          borderColor: 'border-slate-500/50',
          label: '未连接',
        };
    }
  };

  const config = getStatusConfig();
  const StatusIcon = config.icon;

  return (
    <div className="flex items-center justify-between px-4 py-2 bg-slate-800/80 border-b border-slate-700 backdrop-blur-sm">
      <div className="flex items-center gap-4">
        <div className={`flex items-center gap-2 px-3 py-1 rounded-full border ${config.bgColor} ${config.borderColor}`}>
          <StatusIcon size={14} className={config.color} />
          <span className={`text-xs font-medium ${config.color}`}>
            {config.label}
          </span>
        </div>
        <span className="text-xs text-slate-500">{statusMessage}</span>
      </div>

      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <Zap size={14} className="text-yellow-400" />
          <span className="text-xs text-slate-400 font-mono">
            FPS: <span className="text-white">{fps.toFixed(1)}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Clock size={14} className="text-cyan-400" />
          <span className="text-xs text-slate-400 font-mono">
            延迟: <span className="text-white">{latency.toFixed(0)}ms</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Activity size={14} className="text-purple-400" />
          <span className="text-xs text-slate-400 font-mono">
            帧数: <span className="text-white">{frameCount}</span>
          </span>
        </div>

        {keyFrameCount > 0 && (
          <div className="flex items-center gap-2">
            <Film size={14} className="text-amber-400" />
            <span className="text-xs text-slate-400 font-mono">
              关键帧: <span className="text-amber-400">{keyFrameCount}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
