import { useCallback, useEffect, useState } from 'react';
import type { UploadEventMap, UploadTask } from '@upxchunk/core';
import type { createUploader } from '@upxchunk/core';

type UploaderInstance = ReturnType<typeof createUploader>;

export interface UseUploaderInstanceResult {
  tasks: UploadTask[];
  syncTasks: () => void;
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

export function useUploaderInstance(
  uploader: UploaderInstance,
): UseUploaderInstanceResult {
  const [tasks, setTasks] = useState<UploadTask[]>([]);

  const syncTasks = useCallback(() => {
    setTasks([...uploader.getTasks()]);
  }, [uploader]);

  useEffect(() => {
    syncTasks();

    for (const event of watchedEvents) {
      uploader.on(event, syncTasks);
    }

    return () => {
      for (const event of watchedEvents) {
        uploader.off(event, syncTasks);
      }
    };
  }, [uploader, syncTasks]);

  return {
    tasks,
    syncTasks,
  };
}