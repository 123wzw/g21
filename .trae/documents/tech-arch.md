## 1. 架构设计

```mermaid
graph TB
    subgraph "前端 (Browser"
        A["React + TypeScript"]
        B["WebTransport Client"]
        C["Video Source (File/Camera)"]
        D["Canvas Renderer"]
        E["Histogram Visualization"]
        F["Interactive Marker System"]
        G["Zustand State"]
    end
    
    subgraph "服务端 (Node.js)"
        H["Express + TypeScript"]
        I["WebTransport Server (Node HTTP/3)"]
        J["FFmpeg.wasm Frame Extractor"]
        K["Histogram Calculator"]
        L["Frame Metadata Queue"]
    end
    
    C --> B
    B -->|WebTransport Stream| I
    I --> L
    L --> J
    J --> K
    K -->|Frame Metadata| I
    I -->|Stream| B
    B --> D
    D --> E
    D --> F
    G --> D
    G --> E
    G --> F
    A --> G
```

## 2. 技术描述

- 前端：React@18 + TypeScript + Vite + TailwindCSS@3 + Zustand + lucide-react
- 初始化工具：vite-init react-express-ts
- 服务端：Express@4 + TypeScript + @f34r (WebTransport HTTP/3)
- FFmpeg：@ffmpeg/ffmpeg + @ffmpeg/util (WASM版FFmpeg)
- 双向传输协议：WebTransport (HTTP/3 QUIC)
- 数据格式：二进制流传输，帧数据使用Uint8Array，元数据使用JSON序列化

## 3. 核心技术选择说明

### WebTransport 技术栈
- 服务端使用 `@fails-components/webtransport` 实现HTTP/3 QUIC协议
- 前端使用原生浏览器WebTransport API
- 双向流：支持双向流式传输视频数据和元数据

### FFmpeg.wasm 帧抽取
- 使用 `@ffmpeg/ffmpeg` WASM版本
- 实时抽帧：每秒抽取指定帧率的视频帧
- 亮度直方图计算：服务端计算256级亮度直方图

### 前端渲染
- Canvas 2D API绘制视频帧和标记点
- 亮度直方图使用Canvas绘制
- 交互式打点：Canvas点击事件处理

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| / | 视频分析主页 |
| /api/webtransport | WebTransport握手端点 |

## 4. API 与数据类型定义

### 帧元数据类型

```typescript
// 共享类型定义 (shared/types.ts)
export interface FrameMetadata {
  frameIndex: number;
  timestamp: number;
  width: number;
  height: number;
  luminanceHistogram: number[];  // 256长度数组
  avgLuminance: number;
  pixelData?: Uint8Array;  // 可选的帧像素数据(RGBA)
}

export interface Marker {
  id: string;
  frameIndex: number;
  timestamp: number;
  x: number;
  y: number;
  type: 'point' | 'region';
  label?: string;
  color: string;
  createdAt: number;
}

export interface WebTransportMessage<T = unknown> {
  type: 'frame' | 'marker' | 'control' | 'status';
  data: T;
  timestamp: number;
}

export interface ControlMessage {
  action: 'start' | 'pause' | 'stop' | 'config';
  payload?: Record<string, unknown>;
}

export interface StatusMessage {
  status: 'connected' | 'disconnected' | 'processing' | 'error';
  message?: string;
  fps?: number;
  latency?: number;
}
```

### WebTransport 数据流

- 客户端→服务端：视频流二进制流
- 服务端→客户端：帧元数据流
- 双向：控制消息流

## 5. 服务端架构图

```mermaid
graph LR
    A["WebTransport Server"] --> B["Session Manager"]
    B --> C["Video Stream Receiver"]
    B --> D["Metadata Stream Sender"]
    B --> E["Control Message Handler"]
    C --> F["Frame Buffer"]
    F --> G["FFmpeg.wasm Processor"]
    G --> H["Histogram Calculator"]
    H --> D
    E --> G
```

## 6. 前端模块架构

```mermaid
graph LR
    A["App.tsx"] --> B["VideoAnalyzer Page"]
    B --> C["VideoSource"]
    B --> D["WebTransportTransport"]
    B --> E["FrameCanvas"]
    B --> F["HistogramChart"]
    B --> G["MarkerPanel"]
    B --> H["StatusBar"]
    D --> I["useWebTransport Hook"]
    I --> J["Zustand Store"]
    E --> J
    F --> J
    G --> J
```

## 7. 性能优化策略

- 帧数据压缩：传输时只传输必要的元数据，像素数据可选
- 流控：基于网络状况自动调整抽帧频率
- 缓冲机制：前端帧缓冲，平滑渲染
- WebWorker：直方图计算可在WebWorker中进行
