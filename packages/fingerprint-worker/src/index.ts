export interface WorkerFingerprintOptions {
  sampleSize?: number;
  worker?: Worker;
}

export type WorkerFingerprintResolver = (file: File) => Promise<string>;

function createRequestId() {
  return `fp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createWorkerFingerprintResolver(
  options: WorkerFingerprintOptions = {},
): WorkerFingerprintResolver {
  const sampleSize = options.sampleSize ?? 1024 * 1024;

  const worker =
    options.worker ??
    new Worker(new URL('./worker.ts', import.meta.url), {
      type: 'module',
    });

  return function resolveFingerprint(file: File): Promise<string> {
    const id = createRequestId();

    return new Promise((resolve, reject) => {
      const handleMessage = (event: MessageEvent) => {
        const data = event.data as {
          id: string;
          ok: boolean;
          fingerprint?: string;
          error?: string;
        };

        if (data.id !== id) return;

        worker.removeEventListener('message', handleMessage);

        if (data.ok && data.fingerprint) {
          resolve(data.fingerprint);
          return;
        }

        reject(new Error(data.error ?? 'Failed to create fingerprint'));
      };

      const handleError = (error: ErrorEvent) => {
        worker.removeEventListener('message', handleMessage);
        worker.removeEventListener('error', handleError);

        reject(error.error ?? new Error(error.message));
      };

      worker.addEventListener('message', handleMessage);
      worker.addEventListener('error', handleError);

      worker.postMessage({
        id,
        file,
        sampleSize,
      });
    });
  };
}