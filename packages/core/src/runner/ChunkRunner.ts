import type { UploadChunk, UploadTask } from '../type';
import type { UploadAdapter } from '../type';
import type { RetryOptions } from '../type';
import { getRetryDelay, sleep } from '../utils/backoff';

export interface ChunkRunnerContext {
  adapter: UploadAdapter;
  retry: RetryOptions;
  signal?: AbortSignal;
  onProgress?: () => void;
  onError?: (error: unknown, retries: number) => void;
}

export async function runChunk(
  task: UploadTask,
  chunk: UploadChunk,
  ctx: ChunkRunnerContext,
) {
  const blob = task.file.slice(chunk.start, chunk.end);

  while (true) {
    try {
      await ctx.adapter.uploadChunk(task, chunk, blob, ctx.signal);

      chunk.status = 'success';
      chunk.progress = 100;

      ctx.onProgress?.();

      return;
    } catch (error) {
      chunk.retries += 1;
      chunk.status = 'error';

      ctx.onError?.(error, chunk.retries);

      if (chunk.retries > ctx.retry.maxRetries) {
        throw error;
      }

      const delay = getRetryDelay(chunk.retries, ctx.retry);
      await sleep(delay);

      chunk.status = 'uploading';
    }
  }
}