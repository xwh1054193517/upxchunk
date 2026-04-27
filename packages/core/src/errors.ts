export type UpxchunkErrorCode =
  | 'CREATE_TASK_FAILED'
  | 'UPLOAD_CHUNK_FAILED'
  | 'COMPLETE_TASK_FAILED'
  | 'GET_REMOTE_STATE_FAILED'
  | 'TASK_NOT_FOUND'
  | 'TASK_ABORTED'
  | 'PERSISTENCE_FAILED'
  | 'UNKNOWN_ERROR';

export class UpxchunkError extends Error {
  readonly code: UpxchunkErrorCode;
  readonly cause?: unknown;

  constructor(code: UpxchunkErrorCode, message: string, cause?: unknown) {
    super(message);

    this.name = 'UpxchunkError';
    this.code = code;
    this.cause = cause;
  }
}

export function normalizeError(error: unknown): UpxchunkError {
  if (error instanceof UpxchunkError) {
    return error;
  }

  if (error instanceof Error) {
    return new UpxchunkError('UNKNOWN_ERROR', error.message, error);
  }

  return new UpxchunkError('UNKNOWN_ERROR', 'Unknown error', error);
}