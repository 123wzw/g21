import { KeyFrame } from '../../shared/types';
import { useVideoStore } from '../store/useVideoStore';
import { formatTimestamp } from '../../shared/utils';
import { Zap, SkipForward, Trash2 } from 'lucide-react';

interface KeyFrameListProps {
  maxDisplay?: number;
}

export function KeyFrameList({ maxDisplay = 50 }: KeyFrameListProps) {
  const keyFrames = useVideoStore((state) => state.keyFrames);
  const keyFrameCount = useVideoStore((state) => state.keyFrameCount);
  const jumpToKeyFrame = useVideoStore((state) => state.jumpToKeyFrame);
  const clearKeyFrames = useVideoStore((state) => state.clearKeyFrames);
  const currentFrameIndex = useVideoStore((state) => state.currentFrame?.frameIndex);
  const videoConfig = useVideoStore((state) => state.videoConfig);

  const displayedKeyFrames = keyFrames.slice(-maxDisplay);

  const getSimilarityColor = (similarity: number): string => {
    if (similarity >= 0.9) return 'text-green-400';
    if (similarity >= 0.7) return 'text-yellow-400';
    return 'text-red-400';
  };

  const getSimilarityBg = (similarity: number): string => {
    if (similarity >= 0.9) return 'bg-green-500/10 border-green-500/30';
    if (similarity >= 0.7) return 'bg-yellow-500/10 border-yellow-500/30';
    return 'bg-red-500/10 border-red-500/30';
  };

  const handleJump = (frameIndex: number) => {
    jumpToKeyFrame(frameIndex);
  };

  if (keyFrames.length === 0) {
    return (
      <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">关键帧列表</h3>
          </div>
          <span className="text-xs text-slate-500 font-mono">
            {keyFrameCount} 帧
          </span>
        </div>
        <div className="text-center py-8">
          <Zap className="w-8 h-8 text-slate-600 mx-auto mb-2 opacity-50" />
          <p className="text-sm text-slate-500">暂无关键帧</p>
          <p className="text-xs text-slate-600 mt-1">
            差异度阈值: {(videoConfig.keyFrameThreshold * 100).toFixed(0)}%
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-white">关键帧列表</h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-mono">
            {keyFrameCount} 帧
          </span>
          <button
            onClick={clearKeyFrames}
            className="p-1 text-slate-500 hover:text-red-400 transition-colors"
            title="清空列表"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="mb-3 text-xs text-slate-500">
        检测阈值: <span className="text-cyan-400">{(videoConfig.keyFrameThreshold * 100).toFixed(0)}%</span>
        <span className="mx-1">|</span>
        算法: <span className="text-cyan-400">{videoConfig.hashAlgorithm.toUpperCase()}</span>
      </div>

      <div className="space-y-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
        {displayedKeyFrames.map((keyFrame: KeyFrame, index: number) => {
          const isActive = keyFrame.frameIndex === currentFrameIndex;
          return (
            <div
              key={`${keyFrame.frameIndex}-${index}`}
              className={`group flex items-center gap-3 p-2 rounded-lg border transition-all cursor-pointer hover:bg-slate-700/50 ${
                isActive
                  ? 'bg-cyan-500/10 border-cyan-500/50'
                  : getSimilarityBg(keyFrame.similarity)
              }`}
              onClick={() => handleJump(keyFrame.frameIndex)}
            >
              <div className="flex-shrink-0 w-8 h-8 rounded bg-slate-700/50 flex items-center justify-center">
                <Zap className="w-4 h-4 text-amber-400" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-white">
                    #{keyFrame.frameIndex}
                  </span>
                  <span className="text-xs text-slate-500">
                    {formatTimestamp(keyFrame.timestamp)}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className={`text-xs font-mono ${getSimilarityColor(keyFrame.similarity)}`}>
                    相似度: {(keyFrame.similarity * 100).toFixed(1)}%
                  </span>
                  <div className="flex-1 h-1 bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        keyFrame.similarity >= 0.9
                          ? 'bg-green-500'
                          : keyFrame.similarity >= 0.7
                          ? 'bg-yellow-500'
                          : 'bg-red-500'
                      }`}
                      style={{ width: `${keyFrame.similarity * 100}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                className="flex-shrink-0 opacity-0 group-hover:opacity-100 p-1.5 rounded hover:bg-cyan-500/20 text-slate-500 hover:text-cyan-400 transition-all"
                onClick={(e) => {
                  e.stopPropagation();
                  handleJump(keyFrame.frameIndex);
                }}
                title="跳转到该帧"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>

      {keyFrames.length > maxDisplay && (
        <div className="mt-2 text-xs text-center text-slate-500">
          ... 还有 {keyFrames.length - maxDisplay} 个关键帧已省略
        </div>
      )}
    </div>
  );
}
