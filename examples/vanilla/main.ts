import { createUploader } from '@upxchunk/core';
import { createHttpAdapter } from '@upxchunk/adapter-http';
import { createIndexedDbTaskPersistence } from '@upxchunk/persistence-indexeddb';

const fileInput = document.getElementById('fileInput') as HTMLInputElement | null;
const uploadBtn = document.getElementById('uploadBtn') as HTMLButtonElement | null;

if (!fileInput || !uploadBtn) {
  throw new Error('Missing required DOM elements');
}

const uploader = createUploader({
  chunkSize: 1024,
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
    getTaskStatus: '/upload/state',
  }),
  persistence: createIndexedDbTaskPersistence(),
});

uploader.on('task:added', (payload) => {
  console.log('task:added', payload);
});

uploader.on('task:status-change', (payload) => {
  console.log('task:status-change', payload);
});

uploader.on('task:paused', (payload) => {
  console.log('task:paused', payload);
});

uploader.on('task:canceled', (payload) => {
  console.log('task:canceled', payload);
});

uploadBtn.addEventListener('click', async () => {
  const files = fileInput.files;

  if (!files || files.length === 0) {
    console.warn('No files selected');
    return;
  }

  await uploader.addFiles(files);
  await uploader.startAll();

  console.log('Current tasks:', uploader.getTasks());
});