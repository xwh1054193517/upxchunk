import type { TaskPersistence, UploadTask } from '@upxchunk/core';

export function createMemoryPersistence(): TaskPersistence {
  const tasks = new Map<string, UploadTask>();

  return {
    async saveTask(task: UploadTask) {
      tasks.set(task.id, task);
    },

    async getTask(taskId: string) {
      return tasks.get(taskId) ?? null;
    },

    async getTasks() {
      return Array.from(tasks.values());
    },

    async removeTask(taskId: string) {
      tasks.delete(taskId);
    },

    async clear() {
      tasks.clear();
    },
  };
}