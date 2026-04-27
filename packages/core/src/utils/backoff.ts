import type { RetryOptions } from '../type';

export function getRetryDelay(retries: number, options: RetryOptions) {
  if (options.strategy === 'fixed') {
    return options.baseDelay;
  }

  return Math.min(
    options.baseDelay * 2 ** Math.max(retries - 1, 0),
    options.maxDelay,
  );
}

export function sleep(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}