import type { UploadTask } from '../type';
import type { UploadAdapter, RetryOptions } from '../type';
import { runChunk } from './ChunkRunner';

export interface TaskRunnerContext {
  adapter: UploadAdapter;
  retry: RetryOptions;
  chunkConcurrency: number;
  createController: () => AbortController;
  onChunkProgress?: (task: UploadTask) => void;
  onChunkError?: (task: UploadTask, error: unknown) => void;
}

export async function runTaskChunks(
  task: UploadTask,
  ctx: TaskRunnerContext,
) {
  let cursor = 0;

  const runNext = async (): Promise<void> => {
    let chunk = task.chunks[cursor];
    cursor += 1;

    while (chunk && chunk.status === 'success') {
      chunk = task.chunks[cursor];
      cursor += 1;
    }

    if (!chunk) return;

    chunk.status = 'uploading';

    const controller = ctx.createController();

    await runChunk(task, chunk, {
      adapter: ctx.adapter,
      retry: ctx.retry,
      signal: controller.signal,
      onProgress: () => ctx.onChunkProgress?.(task),
      onError: (err) => ctx.onChunkError?.(task, err),
    });

    await runNext();
  };

  const workers = Array.from(
    { length: Math.min(ctx.chunkConcurrency, task.chunks.length) },
    () => runNext(),
  );

  await Promise.all(workers);
}