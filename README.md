# upxchunk

> A headless file upload SDK for web apps, built for large files, batch uploads, and resumable transfers.

一个面向 Web 前端的**无 UI 文件上传 SDK**，专注于：

* 大文件分片上传
* 多文件批量上传
* 断点续传
* 队列调度
* 可插拔适配器

---

## ✨ Features

* 📦 **Chunked Upload** — 支持大文件分片上传
* 🔁 **Resumable Upload** — 支持断点续传（刷新/断网恢复）
* 📁 **Batch Upload** — 支持多文件批量上传
* ⚡ **Concurrency Control** — 支持任务级 & 分片级并发控制
* 🔄 **Retry Mechanism** — 自动重试失败分片
* ⏸️ **Pause / Resume / Cancel** — 支持任务控制
* 🔌 **Pluggable Adapters** — 支持 HTTP / tus / S3 等协议
* 💾 **Persistence** — 支持 IndexedDB 持久化恢复
* 🎯 **Headless** — 无 UI，不绑定任何框架
* 🧩 **Extensible** — 易于二次封装

---

## 📦 Packages

```text
packages/
  core
  adapter-http
  persistence-indexeddb
```

| Package                           | Description   |
| --------------------------------- | ------------- |
| `@upxchunk/core`                  | 核心上传引擎        |
| `@upxchunk/adapter-http`          | HTTP 上传适配器    |
| `@upxchunk/persistence-indexeddb` | IndexedDB 持久化 |

---

## 📦 Installation

```bash
pnpm add @upxchunk/core
pnpm add @upxchunk/adapter-http
pnpm add @upxchunk/persistence-indexeddb
```

---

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

await uploader.addFiles(files)
await uploader.startAll()
```

---

## 📡 Events

```ts
uploader.on('task:progress', ({ taskId, progress }) => {
  console.log(taskId, progress)
})

uploader.on('task:error', ({ taskId, error }) => {
  console.error(taskId, error)
})
```

---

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

---

## 🤔 Why upxchunk?

Most upload libraries are:

* UI-heavy
* tightly coupled to backend APIs
* not designed for resumable large-file workflows

**upxchunk focuses on:**

* headless architecture
* resumable uploads
* pluggable adapters
* frontend-first integration

---

## 🛠 Roadmap

### v0.1.0

* [x] monorepo scaffold
* [x] core / adapter / persistence packages
* [ ] task state machine
* [ ] chunk scheduler
* [ ] retry logic
* [ ] pause / resume / cancel
* [ ] example app

### v0.2.0

* [ ] resumable recovery
* [ ] queue scheduling optimization
* [ ] error model

### v0.3.0

* [ ] tus adapter
* [ ] fingerprint strategy
* [ ] test coverage

---

## 🧑‍💻 Development

```bash
pnpm install
pnpm build
pnpm typecheck
```

---

## 📄 License

MIT
