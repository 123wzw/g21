import { useRef, useState, useCallback } from 'react';
import { Upload, Camera, Video, X } from 'lucide-react';
import { useVideoStore } from '../store/useVideoStore';

interface VideoSourceSelectorProps {
  onVideoData: (data: Uint8Array) => void;
  isProcessing: boolean;
  disabled?: boolean;
}

export function VideoSourceSelector({
  onVideoData,
  isProcessing,
  disabled = false,
}: VideoSourceSelectorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [sourceType, setSourceType] = useState<'file' | 'camera' | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [fileName, setFileName] = useState<string>('');
  const [error, setError] = useState<string>('');

  const clearFrames = useVideoStore((state) => state.clearFrames);

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setFileName(file.name);
    setSourceType('file');
    clearFrames();

    try {
      const arrayBuffer = await file.arrayBuffer();
      const uint8Data = new Uint8Array(arrayBuffer);
      onVideoData(uint8Data);
    } catch (err) {
      setError('Failed to read video file');
      console.error(err);
    }
  }, [onVideoData, clearFrames]);

  const startCamera = useCallback(async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 },
        audio: false,
      });

      videoRef.current!.srcObject = stream;
      await videoRef.current!.play();

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp9',
      });

      chunksRef.current = [];
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const arrayBuffer = await blob.arrayBuffer();
        const uint8Data = new Uint8Array(arrayBuffer);
        onVideoData(uint8Data);
        chunksRef.current = [];
      };

      mediaRecorderRef.current = mediaRecorder;
      setSourceType('camera');
      setIsCameraActive(true);

      mediaRecorder.start(2000);

    } catch (err) {
      setError('Failed to access camera');
      console.error(err);
    }
  }, [onVideoData]);

  const stopCamera = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (videoRef.current?.srcObject instanceof MediaStream) {
      videoRef.current.srcObject.getTracks().forEach(track => track.stop());
    }
    setIsCameraActive(false);
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const clearSource = useCallback(() => {
    stopCamera();
    setSourceType(null);
    setFileName('');
    setError('');
    clearFrames();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [stopCamera, clearFrames]);

  const triggerFileInput = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        <button
          onClick={triggerFileInput}
          disabled={disabled || isProcessing}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-all duration-200 text-white font-medium"
        >
          <Upload size={20} />
          <span>上传视频</span>
        </button>

        {!isCameraActive ? (
          <button
            onClick={startCamera}
            disabled={disabled || isProcessing}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-all duration-200 text-white font-medium"
          >
            <Camera size={20} />
            <span>开启摄像头</span>
          </button>
        ) : (
          <button
            onClick={stopCamera}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-red-600 hover:bg-red-500 rounded-lg transition-all duration-200 text-white font-medium"
          >
            <Video size={20} />
            <span>停止录制</span>
          </button>
        )}
      </div>

      {sourceType && (
        <div className="flex items-center justify-between p-3 bg-slate-800 rounded-lg border border-slate-700">
          <div className="flex items-center gap-2 text-slate-300">
            {sourceType === 'file' ? (
              <>
                <Video size={16} className="text-cyan-400" />
                <span className="text-sm truncate max-w-[200px">{fileName}</span>
              </>
            ) : (
              <>
                <Camera size={16} className="text-cyan-400" />
                <span className="text-sm">摄像头录制中...</span>
              </>
            )}
          </div>
          <button
            onClick={clearSource}
            className="p-1 hover:bg-slate-700 rounded transition-colors"
          >
            <X size={16} className="text-slate-400 hover:text-white" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 bg-red-900/50 border border-red-700 rounded-lg text-red-400 text-sm">
          {error}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        onChange={handleFileSelect}
        className="hidden"
      />
      <video ref={videoRef} className="hidden" playsInline muted />
    </div>
  );
}
