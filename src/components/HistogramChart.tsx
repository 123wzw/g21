import { useRef, useEffect, useMemo } from 'react';
import { normalizeHistogram } from '../../shared/utils';

interface HistogramChartProps {
  data: number[] | null;
  width?: number;
  height?: number;
}

export function HistogramChart({
  data,
  width = 512,
  height = 120,
}: HistogramChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const gradientColors = useMemo(() => {
    const colors: string[] = [];
    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      const r = Math.round(30 + t * 225);
      const g = Math.round(20 + t * 200);
      const b = Math.round(80 + t * 120);
      colors.push(`rgb(${r}, ${g}, ${b})`);
    }
    return colors;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = (height / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    ctx.strokeStyle = '#334155';
    for (let i = 0; i <= 4; i++) {
      const x = (width / 4) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    if (!data || data.length === 0) {
      ctx.fillStyle = '#475569';
      ctx.font = '12px Space Grotesk, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('等待直方图数据...', width / 2, height / 2 + 4);
      ctx.textAlign = 'left';
      return;
    }

    const normalized = normalizeHistogram(data);
    const barWidth = width / 256;

    for (let i = 0; i < 256; i++) {
      const barHeight = normalized[i] * (height - 10);
      const x = i * barWidth;
      const y = height - barHeight;

      const gradient = ctx.createLinearGradient(x, y, x, height);
      gradient.addColorStop(0, gradientColors[i]);
      gradient.addColorStop(1, gradientColors[i] + '40');

      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, barWidth - 0.5, barHeight);
    }

    const avgIndex = data.reduce((sum, count, idx) => sum + idx * count, 0) /
      data.reduce((sum, count) => sum + count, 0);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(avgIndex * barWidth, 0);
    ctx.lineTo(avgIndex * barWidth, height);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#f59e0b';
    ctx.font = '10px JetBrains Mono, monospace';
    ctx.fillText(`μ=${avgIndex.toFixed(1)}`, avgIndex * barWidth + 4, 12);

    ctx.fillStyle = '#64748b';
    ctx.font = '10px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('暗', 4, height - 4);
    ctx.textAlign = 'right';
    ctx.fillText('亮', width - 4, height - 4);
    ctx.textAlign = 'left';

  }, [data, width, height, gradientColors]);

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-medium text-slate-300">亮度直方图</h3>
        {data && (
          <span className="text-xs text-slate-500 font-mono">
            256 bins
          </span>
        )}
      </div>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className="w-full rounded-lg border border-slate-700"
      />
    </div>
  );
}
