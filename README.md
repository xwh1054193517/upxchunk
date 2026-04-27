# upxchunk

> A headless file upload SDK for web apps, built for large files, batch uploads, and resumable transfers.

一个面向 Web 前端的**无 UI 文件上传 SDK**，专注于：

- 大文件分片上传
- 多文件批量上传
- 断点续传
- 队列调度
- 可插拔适配器

***

## ✨ Features

- 📦 **Chunked Upload** — 支持大文件分片上传
- 🔁 **Resumable Upload** — 支持断点续传（刷新/断网恢复）
- 📁 **Batch Upload** — 支持多文件批量上传
- ⚡ **Concurrency Control** — 支持任务级 & 分片级并发控制
- 🔄 **Retry Mechanism** — 自动重试失败分片
- ⏸️ **Pause / Resume / Cancel** — 支持任务控制
- 🔌 **Pluggable Adapters** — 支持 HTTP / tus / S3 等协议
- 💾 **Persistence** — 支持 IndexedDB 持久化恢复
- 🎯 **Headless** — 无 UI，不绑定任何框架
- 🧩 **Extensible** — 易于二次封装

***

## 📦 Packages

| Package                           | Description     |
| --------------------------------- | --------------- |
| `@upxchunk/core`                  | 核心上传引擎          |
| `@upxchunk/adapter-http`          | HTTP 上传适配器      |
| `@upxchunk/adapter-s3`            | S3 上传适配器        |
| `@upxchunk/persistence-indexeddb` | IndexedDB 持久化   |
| `@upxchunk/persistence-memory`    | 内存持久化，适合测试和临时任务 |

***

## 📦 Installation

```bash
pnpm add @upxchunk/core
pnpm add @upxchunk/adapter-http
pnpm add @upxchunk/persistence-indexeddb
```

***

## 🚀 Quick Start

```ts
import { createUploader } from '@upxchunk/core'
import { createHttpAdapter } from '@upxchunk/adapter-http'
import { createIndexedDBPersistence } from '@upxchunk/persistence-indexeddb'

const uploader = createUploader({
  chunkSize: 5 * 1024 * 1024,
  concurrency: {
    task: 2,
    chunk: 2,
  },
  retry: {
    maxRetries: 3,
    baseDelay: 1000,
    maxDelay: 10000,
    strategy: 'exponential',
  },
  adapter: createHttpAdapter({
    createTask: '/upload/init',
    uploadChunk: '/upload/chunk',
    completeTask: '/upload/complete',
    getTaskState: '/upload/state',
  }),
  persistence: createIndexedDBPersistence(),
})

// 监听上传进度
uploader.on('task:progress', ({ taskId, progress, uploadBytes }) => {
  console.log(`[${taskId}] ${progress}% (${uploadBytes} bytes)`)
})

// 监听任务错误
uploader.on('task:error', ({ taskId, error }) => {
  console.error(`[${taskId}] Error:`, error)
})

// 监听任务状态变化
uploader.on('task:status-change', ({ taskId, prev, next }) => {
  console.log(`[${taskId}] ${prev} -> ${next}`)
})

// 添加文件
const tasks = await uploader.addFiles(files)

// 开始所有任务
await uploader.startAll()
```

***

## 📚 API Reference

### `createUploader(options)`

创建一个新的上传器实例。

**Options:**

| Option        | Type                          | Required | Default                  | Description     |
| ------------- | ----------------------------- | -------- | ------------------------ | --------------- |
| `chunkSize`   | `number`                      | ✅        | -                        | 分片大小（字节），建议 5MB |
| `adapter`     | `UploadAdapter`               | ✅        | -                        | 上传适配器           |
| `concurrency` | `Partial<ConcurrencyOptions>` | ❌        | `{ task: 2, chunk: 2 }`  | 并发控制选项          |
| `retry`       | `Partial<RetryOptions>`       | ❌        | `{ maxRetries: 3, ... }` | 重试选项            |
| `persistence` | `TaskPersistence`             | ❌        | -                        | 持久化适配器          |

### ConcurrencyOptions

```ts
interface ConcurrencyOptions {
  task: number;    // 最大并发任务数
  chunk: number;   // 每个任务最大并发分片数
}
```

### RetryOptions

```ts
interface RetryOptions {
  maxRetries: number;       // 最大重试次数
  baseDelay: number;        // 基础延迟（毫秒）
  maxDelay: number;         // 最大延迟（毫秒）
  strategy: 'fixed' | 'exponential';  // 延迟策略
}
```

***

### Instance Methods

#### `uploader.addFile(file: File): Promise<UploadTask>`

添加单个文件到上传队列。

```ts
const task = await uploader.addFile(fileInput.files[0])
console.log('Task created:', task.id)
```

#### `uploader.addFiles(files: File[] | FileList): Promise<UploadTask[]>`

批量添加文件到上传队列。

```ts
const tasks = await uploader.addFiles(fileInput.files)
console.log(`Added ${tasks.length} tasks`)
```

#### `uploader.start(taskId: string): Promise<void>`

开始指定任务的上传。

```ts
await uploader.start(taskId)
```

#### `uploader.startAll(): Promise<void>`

开始所有待处理任务的上传。

```ts
await uploader.startAll()
```

#### `uploader.pause(taskId: string): Promise<void>`

暂停指定任务。

```ts
await uploader.pause(taskId)
```

#### `uploader.resume(taskId: string): Promise<void>`

恢复指定任务的下载。

```ts
await uploader.resume(taskId)
```

#### `uploader.cancel(taskId: string): Promise<void>`

取消指定任务。

```ts
await uploader.cancel(taskId)
```

#### `uploader.getTask(taskId: string): UploadTask | undefined`

获取指定任务。

#### `uploader.getTasks(): UploadTask[]`

获取所有任务。

#### `uploader.on(event, handler)`

监听上传事件。

#### `uploader.off(event, handler)`

取消监听上传事件。

***

## 📡 Events

### Event Types

| Event                | Payload                                  | Description      |
| -------------------- | ---------------------------------------- | ---------------- |
| `task:added`         | `{ task: UploadTask }`                   | 任务添加成功           |
| `task:restored`      | `{ task: UploadTask }`                   | 任务从持久化恢复         |
| `task:status-change` | `{ taskId, prev, next }`                 | 任务状态变化           |
| `task:progress`      | `{ taskId, progress, uploadBytes }`      | 任务进度更新           |
| `task:error`         | `{ taskId, error }`                      | 任务发生错误           |
| `task:paused`        | `{ taskId }`                             | 任务已暂停            |
| `task:canceled`      | `{ taskId }`                             | 任务已取消            |
| `chunk:error`        | `{ taskId, chunkIndex, error, retries }` | 分片上传错误           |
| `queue:idle`         | `{}`                                     | 所有任务完成（成功/失败/取消） |

### Usage Example

```ts
uploader.on('task:progress', ({ taskId, progress, uploadBytes }) => {
  const percent = Math.round(progress)
  console.log(`Upload ${taskId}: ${percent}% (${uploadBytes} bytes transferred)`)
})

uploader.on('task:error', ({ taskId, error }) => {
  console.error(`Task ${taskId} failed:`, error)
})

uploader.on('queue:idle', () => {
  console.log('All uploads completed!')
})
```

***

## 📊 Types

### TaskStatus

任务状态枚举：

```ts
type TaskStatus =
  | 'pending'    // 等待中
  | 'preparing'  // 准备中
  | 'uploading'  // 上传中
  | 'paused'     // 已暂停
  | 'success'    // 上传成功
  | 'error'      // 上传失败
  | 'canceled'   // 已取消
```

### ChunkStatus

分片状态枚举：

```ts
type ChunkStatus =
  | 'pending'   // 等待中
  | 'uploading'  // 上传中
  | 'success'   // 上传成功
  | 'error'     // 上传失败
```

### UploadTask

```ts
interface UploadTask {
  id: string;
  file: File;
  fingerprint: string;
  name: string;
  size: number;
  status: TaskStatus;
  progress: number;       // 0-100
  uploadBytes: number;    // 已上传字节数
  chunkSize: number;
  chunks: UploadChunk[];
  createdAt: number;
  updatedAt: number;
  remoteTaskId?: string;
}
```

### UploadChunk

```ts
interface UploadChunk {
  taskId: string;
  index: number;
  start: number;         // 起始字节
  end: number;            // 结束字节
  size: number;           // 分片大小
  progress: number;       // 0-100
  status: ChunkStatus;
  retries: number;        // 当前重试次数
}
```

***

## 🔌 Custom Adapter

适配器用于对接不同的上传协议。

### UploadAdapter Interface

```ts
interface UploadAdapter {
  // 创建远程上传任务
  createRemoteTask(task: UploadTask): Promise<{
    remoteTaskId: string;
    uploadChunkIndexes: number[];  // 已完成的分片索引
  }>;

  // 上传单个分片
  uploadChunk(
    task: UploadTask,
    chunk: UploadChunk,
    blob: Blob,
    signal?: AbortSignal
  ): Promise<{ etags?: string[] }>;

  // 完成上传任务
  completeTask(task: UploadTask): Promise<{
    fileId?: string;
    url?: string;
  }>;

  // 获取远程任务状态（用于断点续传）
  getRemoteTaskStatus(task: UploadTask): Promise<{
    uploadChunkIndexes: number[];
    completed: boolean;
  }>;
}
```

### Example: Custom HTTP Adapter

```ts
const adapter = createHttpAdapter({
  createTask: '/api/upload/init',
  uploadChunk: '/api/upload/chunk',
  completeTask: '/api/upload/complete',
  getTaskState: '/api/upload/state',
})
```

***

## 💾 Persistence

### createIndexedDBPersistence()

基于 IndexedDB 的持久化实现，支持跨会话恢复上传任务。

```ts
import { createIndexedDBPersistence } from '@upxchunk/persistence-indexeddb'

const persistence = createIndexedDBPersistence({
  name: 'upxchunk-db',
  version: 1,
})

const uploader = createUploader({
  // ...
  persistence,
})

// 恢复之前未完成的任务
uploader.on('task:restored', ({ task }) => {
  console.log('Restored task:', task.id)
})
```

***

## 🧠 Core Concepts

### Task

每个文件对应一个上传任务，包含状态、进度和分片集合。

### Chunk

文件被拆分为多个 chunk，独立上传，支持失败重试。

### Scheduler

上传调度器，控制并发、任务队列和重试策略。

### Adapter

用于适配不同后端上传协议（HTTP / tus / S3 等）。

### Persistence

用于持久化任务状态，实现断点续传。

***

## 🛠 Development

```bash
# 安装依赖
pnpm install

# 构建所有包
pnpm build

# 类型检查
pnpm typecheck

# 运行测试
pnpm test
```

***

## 🛠 Roadmap

### v0.1.0

- [x] monorepo scaffold
- [x] core / adapter / persistence packages
- [x] chunk scheduler
- [x] retry logic
- [x] pause / resume / cancel
- [ ] example app

### v0.2.0

- [ ] resumable recovery
- [ ] queue scheduling optimization
- [ ] error model

### v0.3.0

- [ ] fingerprint strategy
- [ ] test coverage

***

## 🤔 Why upxchunk?

Most upload libraries are:

- UI-heavy
- tightly coupled to backend APIs
- not designed for resumable large-file workflows

**upxchunk focuses on:**

- headless architecture
- resumable uploads
- pluggable adapters
- frontend-first integration

***

## 📄 License

MIT
