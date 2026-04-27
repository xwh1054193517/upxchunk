import { useMemo } from 'react';
import { createUploader } from '@upxchunk/core';
import { useUploaderInstance } from '@upxchunk/react';
import { createHttpAdapter } from '@upxchunk/adapter-http';
import { createIndexedDbTaskPersistence } from '@upxchunk/persistence-indexeddb';
import { createWorkerFingerprintResolver } from '@upxchunk/fingerprint-worker';

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';

  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let index = 0;

  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }

  return `${value.toFixed(2)} ${units[index]}`;
}

function formatEta(ms: number) {
  if (!Number.isFinite(ms)) return '--';

  const seconds = Math.ceil(ms / 1000);

  if (seconds < 60) return `${seconds}s`;

  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;

  return `${minutes}m ${rest}s`;
}

export function UploadDemo() {
  const uploader = useMemo(() => {
    return createUploader({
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
        createTask: 'http://localhost:4000/upload/init',
        uploadChunk: 'http://localhost:4000/upload/chunk',
        completeTask: 'http://localhost:4000/upload/complete',
        getTaskStatus: 'http://localhost:4000/upload/state',
      }),
      persistence: createIndexedDbTaskPersistence(),
      fingerprint: createWorkerFingerprintResolver(),
    });
  }, []);

  const { tasks } = useUploaderInstance(uploader);

  return (
    <main style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <h1>upxchunk React example</h1>

      <p>
        Headless file upload SDK example with chunk upload, retry,
        resumable upload and Web Worker fingerprint.
      </p>

      <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
        <input
          type="file"
          multiple
          onChange={(event) => {
            if (event.target.files) {
              void uploader.addFiles(event.target.files);
            }
          }}
        />

        <button onClick={() => void uploader.startAll()}>
          Start All
        </button>

        <button onClick={() => void uploader.restore({ autoResume: true })}>
          Restore
        </button>
      </div>

      <div style={{ display: 'grid', gap: 12 }}>
        {tasks.map((task:any) => (
          <section
            key={task.id}
            style={{
              border: '1px solid #ddd',
              borderRadius: 8,
              padding: 12,
            }}
          >
            <strong>{task.name}</strong>

            <div style={{ marginTop: 8 }}>
              Status: {task.status}
            </div>

            <div>
              Progress: {task.progress}%
            </div>

            <div>
              Uploaded: {formatBytes(task.uploadedBytes)} / {formatBytes(task.size)}
            </div>

            <div>
              Speed: {formatBytes(task.speed ?? 0)}/s
            </div>

            <div>
              ETA: {formatEta(task.eta ?? Infinity)}
            </div>

            <progress
              value={task.progress}
              max={100}
              style={{ width: '100%', marginTop: 8 }}
            />

            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button onClick={() => void uploader.start(task.id)}>
                Start
              </button>

              <button onClick={() => uploader.pause(task.id)}>
                Pause
              </button>

              <button onClick={() => void uploader.resume(task.id)}>
                Resume
              </button>

              <button onClick={() => uploader.cancel(task.id)}>
                Cancel
              </button>
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}