import { FrameMetadata } from '../../shared/types';
import { Layers, Clock, Maximize2, Sun, Zap, Hash, Target, AlertTriangle } from 'lucide-react';

interface FrameMetadataPanelProps {
  frame: FrameMetadata | null;
}

export function FrameMetadataPanel({ frame }: FrameMetadataPanelProps) {
  if (!frame) {
    return (
      <div className="space-y-3">
        <h3 className="text-sm font-medium text-slate-300">帧元数据</h3>
        <div className="p-4 bg-slate-800/50 rounded-lg border border-slate-700">
          <p className="text-sm text-slate-500 text-center">等待帧数据...</p>
        </div>
      </div>
    );
  }

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(2);
    return `${mins.toString().padStart(2, '0')}:${secs.padStart(5, '0')}`;
  };

  const getLuminanceLevel = (avg: number): { label: string; color: string } => {
    if (avg < 64) return { label: '暗', color: 'text-slate-400' };
    if (avg < 128) return { label: '较暗', color: 'text-yellow-400' };
    if (avg < 192) return { label: '适中', color: 'text-green-400' };
    return { label: '明亮', color: 'text-cyan-400' };
  };

  const luminanceLevel = getLuminanceLevel(frame.avgLuminance);

  const stats = [
    {
      icon: Layers,
      label: '帧序号',
      value: `#${frame.frameIndex}`,
      color: 'text-cyan-400',
    },
    {
      icon: Clock,
      label: '时间戳',
      value: formatTime(frame.timestamp),
      color: 'text-purple-400',
    },
    {
      icon: Maximize2,
      label: '分辨率',
      value: `${frame.width} × ${frame.height}`,
      color: 'text-green-400',
    },
    {
      icon: Sun,
      label: '平均亮度',
      value: `${frame.avgLuminance.toFixed(1)}`,
      color: luminanceLevel.color,
      subLabel: luminanceLevel.label,
    },
    {
      icon: Zap,
      label: '数据大小',
      value: frame.pixelData
        ? `${(frame.pixelData.length / 1024).toFixed(1)} KB`
        : 'N/A',
      color: 'text-yellow-400',
    },
  ];

  if (frame.similarity !== undefined) {
    stats.push({
      icon: Target,
      label: '帧相似度',
      value: `${(frame.similarity * 100).toFixed(1)}%`,
      color: frame.similarity >= 0.9 ? 'text-green-400' : frame.similarity >= 0.7 ? 'text-yellow-400' : 'text-red-400',
    });
  }

  if (frame.isKeyFrame) {
    stats.push({
      icon: AlertTriangle,
      label: '关键帧',
      value: '是',
      color: 'text-amber-400',
    });
  }

  if (frame.imageHash) {
    stats.push({
      icon: Hash,
      label: '感知哈希',
      value: frame.imageHash.substring(0, 16) + '...',
      color: 'text-slate-400',
      subLabel: frame.imageHash.length + ' bits',
    });
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-slate-300">帧元数据</h3>
      <div className="space-y-2">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div
              key={index}
              className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg border border-slate-700 hover:border-slate-600 transition-colors"
            >
              <div className={`p-2 rounded-md bg-slate-700/50 ${stat.color}`}>
                <Icon size={16} />
              </div>
              <div className="flex-1">
                <p className="text-xs text-slate-500">{stat.label}</p>
                <div className="flex items-center gap-2">
                  <p className={`text-sm font-mono font-medium ${stat.color}`}>
                    {stat.value}
                  </p>
                  {stat.subLabel && (
                    <span className="text-xs px-1.5 py-0.5 bg-slate-700 rounded text-slate-400">
                      {stat.subLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
