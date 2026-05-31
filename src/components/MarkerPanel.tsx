import { useCallback } from 'react';
import { Trash2, Download, MapPin, Circle } from 'lucide-react';
import { Marker, MARKER_COLORS } from '../../shared/types';
import { useVideoStore } from '../store/useVideoStore';

interface MarkerPanelProps {
  markers: Marker[];
  currentFrameIndex: number;
}

export function MarkerPanel({ markers, currentFrameIndex }: MarkerPanelProps) {
  const {
    removeMarker,
    clearMarkers,
    selectedMarkerType,
    setSelectedMarkerType,
    selectedColorIndex,
    setSelectedColorIndex,
  } = useVideoStore();

  const currentFrameMarkers = markers.filter(m => m.frameIndex === currentFrameIndex);

  const exportMarkers = useCallback(() => {
    const data = JSON.stringify(markers, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `markers_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [markers]);

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(2);
    return `${mins.toString().padStart(2, '0')}:${secs.padStart(5, '0')}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-slate-300">标记工具</h3>
        <div className="flex gap-2">
          {markers.length > 0 && (
            <>
              <button
                onClick={exportMarkers}
                className="p-2 hover:bg-slate-700 rounded-lg transition-colors text-slate-400 hover:text-cyan-400"
                title="导出标记"
              >
                <Download size={16} />
              </button>
              <button
                onClick={clearMarkers}
                className="p-2 hover:bg-slate-700 rounded-lg transition-colors text-slate-400 hover:text-red-400"
                title="清除所有标记"
              >
                <Trash2 size={16} />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-xs text-slate-500 mb-1 block">标记类型</label>
          <div className="flex gap-2">
            <button
              onClick={() => setSelectedMarkerType('point')}
              className={`flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                selectedMarkerType === 'point'
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
              }`}
            >
              <MapPin size={14} />
              点标记
            </button>
            <button
              onClick={() => setSelectedMarkerType('region')}
              className={`flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                selectedMarkerType === 'region'
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
              }`}
            >
              <Circle size={14} />
              区域标记
            </button>
          </div>
        </div>

        <div>
          <label className="text-xs text-slate-500 mb-1 block">标记颜色</label>
          <div className="flex gap-2 flex-wrap">
            {MARKER_COLORS.map((color, index) => (
              <button
                key={color}
                onClick={() => setSelectedColorIndex(index)}
                className={`w-8 h-8 rounded-lg transition-all ${
                  selectedColorIndex === index
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900 scale-110'
                    : 'hover:scale-105'
                }`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-slate-700 pt-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium text-slate-300">
            标记列表
          </h3>
          <span className="text-xs text-slate-500 font-mono">
            {markers.length} 个标记
          </span>
        </div>

        {currentFrameIndex >= 0 && currentFrameMarkers.length > 0 && (
          <div className="mb-3 pb-3 border-b border-slate-700">
            <p className="text-xs text-cyan-400 mb-2">当前帧标记 ({currentFrameMarkers.length})</p>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {currentFrameMarkers.map(marker => (
                <MarkerItem
                  key={marker.id}
                  marker={marker}
                  onRemove={removeMarker}
                  formatTime={formatTime}
                  isCurrentFrame
                />
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2 max-h-60 overflow-y-auto">
          {markers.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <MapPin size={24} className="mx-auto mb-2 opacity-50" />
              <p className="text-sm">点击视频帧添加标记</p>
            </div>
          ) : (
            markers.slice().reverse().map(marker => (
              <MarkerItem
                key={marker.id}
                marker={marker}
                onRemove={removeMarker}
                formatTime={formatTime}
                isCurrentFrame={marker.frameIndex === currentFrameIndex}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

interface MarkerItemProps {
  marker: Marker;
  onRemove: (id: string) => void;
  formatTime: (seconds: number) => string;
  isCurrentFrame: boolean;
}

function MarkerItem({ marker, onRemove, formatTime, isCurrentFrame }: MarkerItemProps) {
  return (
    <div
      className={`flex items-center gap-2 p-2 rounded-lg transition-all ${
        isCurrentFrame ? 'bg-cyan-900/30 border border-cyan-700/50' : 'bg-slate-800/50 hover:bg-slate-800'
      }`}
    >
      <div
        className="w-3 h-3 rounded-full flex-shrink-0"
        style={{ backgroundColor: marker.color }}
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-slate-300">
            帧 {marker.frameIndex}
          </span>
          {isCurrentFrame && (
            <span className="px-1.5 py-0.5 bg-cyan-500/20 text-cyan-400 text-[10px] rounded">
              当前
            </span>
          )}
        </div>
        <div className="text-[10px] text-slate-500 font-mono">
          {formatTime(marker.timestamp)} · ({(marker.x * 100).toFixed(1)}%, {(marker.y * 100).toFixed(1)}%)
        </div>
      </div>
      <button
        onClick={() => onRemove(marker.id)}
        className="p-1 hover:bg-slate-700 rounded transition-colors text-slate-500 hover:text-red-400"
      >
        <Trash2 size={12} />
      </button>
    </div>
  );
}
