import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  createUploader,
  type CreateUploaderOptions,
  type UploadEventMap,
  type UploadTask,
} from '@upxchunk/core';

type UploaderInstance = ReturnType<typeof createUploader>;

export interface UseUploaderResult {
  uploader: UploaderInstance;
  tasks: UploadTask[];
  addFile: (file: File) => Promise<UploadTask>;
  addFiles: (files: File[] | FileList) => Promise<UploadTask[]>;
  start: (taskId: string) => Promise<void>;
  startAll: () => Promise<void>;
  pause: (taskId: string) => void;
  resume: (taskId: string) => Promise<void>;
  cancel: (taskId: string) => void;
  restore: (options?: { autoResume?: boolean }) => Promise<UploadTask[]>;
}

const watchedEvents = [
  'task:added',
  'task:restored',
  'task:status-change',
  'task:progress',
  'task:error',
  'task:paused',
  'task:canceled',
  'queue:idle',
] satisfies Array<keyof UploadEventMap>;

export function useUploader(options: CreateUploaderOptions): UseUploaderResult {
  const [tasks, setTasks] = useState<UploadTask[]>([]);

  const uploader = useMemo(() => {
    return createUploader(options);
  }, [options]);

  const syncTasks = useCallback(() => {
    setTasks([...uploader.getTasks()]);
  }, [uploader]);

  useEffect(() => {
    for (const event of watchedEvents) {
      uploader.on(event, syncTasks);
    }

    return () => {
      for (const event of watchedEvents) {
        uploader.off(event, syncTasks);
      }
    };
  }, [uploader, syncTasks]);

  const addFile = useCallback(
    async (file: File) => {
      const task = await uploader.addFile(file);
      syncTasks();
      return task;
    },
    [uploader, syncTasks],
  );

  const addFiles = useCallback(
    async (files: File[] | FileList) => {
      const result = await uploader.addFiles(files);
      syncTasks();
      return result;
    },
    [uploader, syncTasks],
  );

  const start = useCallback(
    async (taskId: string) => {
      await uploader.start(taskId);
      syncTasks();
    },
    [uploader, syncTasks],
  );

  const startAll = useCallback(async () => {
    await uploader.startAll();
    syncTasks();
  }, [uploader, syncTasks]);

  const resume = useCallback(
    async (taskId: string) => {
      await uploader.resume(taskId);
      syncTasks();
    },
    [uploader, syncTasks],
  );

  const restore = useCallback(
    async (restoreOptions?: { autoResume?: boolean }) => {
      const result = await uploader.restore(restoreOptions);
      syncTasks();
      return result;
    },
    [uploader, syncTasks],
  );

  return {
    uploader,
    tasks,
    addFile,
    addFiles,
    start,
    startAll,
    pause: uploader.pause.bind(uploader),
    resume,
    cancel: uploader.cancel.bind(uploader),
    restore,
  };
}
