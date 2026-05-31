import { useRef, useEffect, useCallback, useState, useMemo } from 'react';
import { FrameMetadata, Marker } from '../../shared/types';
import { useVideoStore } from '../store/useVideoStore';

interface FrameCanvasProps {
  frame: FrameMetadata | null;
  markers: Marker[];
  width?: number;
  height?: number;
  maxFps?: number;
}

export function FrameCanvas({
  frame,
  markers,
  width = 640,
  height = 480,
  maxFps = 30,
}: FrameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const lastRenderRef = useRef<number>(0);
  const frameRef = useRef<FrameMetadata | null>(null);
  const mousePosRef = useRef<{ x: number; y: number } | null>(null);
  const isHoveringRef = useRef(false);

  const [, forceUpdate] = useState({});

  const addMarker = useVideoStore((state) => state.addMarker);
  const currentFrameIndex = frame?.frameIndex ?? -1;
  const currentTimestamp = frame?.timestamp ?? 0;

  useEffect(() => {
    frameRef.current = frame;
  }, [frame]);

  const drawFrame = useCallback((ctx: CanvasRenderingContext2D, frameData: FrameMetadata) => {
    if (frameData.pixelData) {
      const imageData = ctx.createImageData(frameData.width, frameData.height);
      imageData.data.set(frameData.pixelData);
      ctx.putImageData(imageData, 0, 0);
    } else {
      const brightness = frameData.avgLuminance ?? 128;
      const gradient = ctx.createRadialGradient(
        frameData.width / 2, frameData.height / 2, 0,
        frameData.width / 2, frameData.height / 2, frameData.width
      );
      gradient.addColorStop(0, `rgb(${brightness}, ${brightness + 20}, ${brightness + 40})`);
      gradient.addColorStop(1, `rgb(${brightness - 40}, ${brightness - 20}, ${brightness})`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, frameData.width, frameData.height);

      const waveOffset = (performance.now() / 100) % (frameData.width * 2);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x < frameData.width; x += 5) {
        const y = frameData.height / 2 + Math.sin((x + waveOffset) * 0.05) * 50 +
                  Math.sin((x + waveOffset) * 0.02) * 30;
        if (x === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      ctx.fillStyle = 'rgba(34, 211, 238, 0.3)';
      ctx.font = 'bold 48px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`#${frameData.frameIndex}`, frameData.width / 2, frameData.height / 2 + 15);
      ctx.textAlign = 'left';
    }
  }, []);

  const drawMarkers = useCallback((ctx: CanvasRenderingContext2D, frameMarkers: Marker[]) => {
    for (const marker of frameMarkers) {
      const x = marker.x * width;
      const y = marker.y * height;

      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fillStyle = marker.color + '40';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fillStyle = marker.color;
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x - 12, y);
      ctx.lineTo(x - 4, y);
      ctx.moveTo(x + 4, y);
      ctx.lineTo(x + 12, y);
      ctx.moveTo(x, y - 12);
      ctx.lineTo(x, y - 4);
      ctx.moveTo(x, y + 4);
      ctx.lineTo(x, y + 12);
      ctx.strokeStyle = marker.color;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }, [width, height]);

  const drawCrosshair = useCallback((ctx: CanvasRenderingContext2D, x: number, y: number) => {
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.6)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);

    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();

    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(34, 211, 238, 0.9)';
    ctx.font = '12px JetBrains Mono, monospace';
    ctx.fillText(`(${Math.round(x)}, ${Math.round(y)})`, x + 10, y - 10);
  }, [width, height]);

  const drawOverlay = useCallback((ctx: CanvasRenderingContext2D, frameIdx: number, timestamp: number) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 30);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.7)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, 30);

    ctx.fillStyle = '#ffffff';
    ctx.font = '12px JetBrains Mono, monospace';
    ctx.fillText(`Frame: ${frameIdx}`, 12, 20);
    ctx.fillText(`Time: ${timestamp.toFixed(2)}s`, 120, 20);
  }, [width]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const frameInterval = 1000 / maxFps;

    const render = (timestamp: number) => {
      if (timestamp - lastRenderRef.current < frameInterval) {
        animationRef.current = requestAnimationFrame(render);
        return;
      }
      lastRenderRef.current = timestamp;

      const currentFrame = frameRef.current;
      const mousePos = mousePosRef.current;
      const isHovering = isHoveringRef.current;

      ctx.clearRect(0, 0, width, height);

      if (!currentFrame) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = '#475569';
        ctx.font = '16px Space Grotesk, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('等待视频帧...', width / 2, height / 2);
        ctx.textAlign = 'left';
      } else {
        drawFrame(ctx, currentFrame);
        drawOverlay(ctx, currentFrame.frameIndex, currentFrame.timestamp);

        const frameMarkers = markers.filter(m => m.frameIndex === currentFrame.frameIndex);
        drawMarkers(ctx, frameMarkers);

        if (isHovering && mousePos) {
          drawCrosshair(ctx, mousePos.x, mousePos.y);
        }
      }

      animationRef.current = requestAnimationFrame(render);
    };

    animationRef.current = requestAnimationFrame(render);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    };
  }, [width, height, maxFps, markers, drawFrame, drawMarkers, drawCrosshair, drawOverlay]);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = width / rect.width;
    const scaleY = height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    mousePosRef.current = { x, y };
    forceUpdate({});
  }, [width, height]);

  const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (currentFrameIndex < 0) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;

    addMarker(x, y, currentFrameIndex, currentTimestamp);
  }, [currentFrameIndex, currentTimestamp, addMarker]);

  const handleMouseEnter = useCallback(() => {
    isHoveringRef.current = true;
    forceUpdate({});
  }, []);

  const handleMouseLeave = useCallback(() => {
    isHoveringRef.current = false;
    mousePosRef.current = null;
    forceUpdate({});
  }, []);

  return (
    <div className="relative w-full">
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        onClick={handleClick}
        onMouseMove={handleMouseMove}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="w-full h-auto rounded-lg border-2 border-slate-700 cursor-crosshair shadow-2xl transition-all duration-300 hover:border-cyan-500/50"
        style={{ aspectRatio: `${width}/${height}` }}
      />
      {frame && (
        <div className="absolute top-3 right-3 flex gap-2">
          <div className="px-3 py-1 bg-green-500/20 border border-green-500/50 rounded-full text-green-400 text-xs font-mono">
            LIVE
          </div>
          <div className="px-3 py-1 bg-slate-800/80 border border-slate-600 rounded-full text-cyan-400 text-xs font-mono">
            {width}×{height}
          </div>
        </div>
      )}
    </div>
  );
}
