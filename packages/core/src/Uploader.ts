import { createChunks } from "./ChunkFactory";
import { EventBus } from "./EventBus";
import { TaskStore } from "./TaskStore";
import { CreateUploaderOptions, RetryOptions, UploadEventMap, UploadTask } from "./type";
import { getRetryDelay, sleep } from './utils/backoff';
import { normalizeError, UpxchunkError } from './errors';
import { createFileFingerprint } from './utils/fingerprint';
import { runTaskChunks } from "./runner/TaskRunner";


// 创建上传任务ID
function createTaskId(){
    return `task-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;
}

export class Uploader{
    private events = new EventBus();

    private store = new TaskStore();

    private options:CreateUploaderOptions;

    private abortControllers = new Map<string, Set<AbortController>>();
    constructor(options:CreateUploaderOptions){
        this.options = {
            ...options,
            concurrency:{
                task:2,
                chunk:2,
                ...options.concurrency
            },
            retry:{
                maxRetries:3,
                baseDelay:1000,
                maxDelay:10000,
                strategy:'exponential',
                ...options.retry
            }
        }
    }
    // 设置任务状态
    private setTaskStatus(task: UploadTask, status: UploadTask['status']) {
        const prev = task.status;

        if (prev === status) {
          return;
        }

        task.status = status;
        task.updatedAt = Date.now();

        this.events.emit('task:status-change', {
          taskId: task.id,
          prev,
          next: status,
        });
    }

    // 同步任务状态与远程状态
    private syncTaskWithRemoteState = async (task: UploadTask) => {
        if (!this.options.adapter.getRemoteTaskStatus) {
          return;
        }

        if (!task.remoteTaskId) {
          return;
        }

        const remoteState = await this.options.adapter.getRemoteTaskStatus(task);

        const uploadedSet = new Set(remoteState.uploadChunkIndexes);

        for (const chunk of task.chunks) {
          if (uploadedSet.has(chunk.index)) {
            chunk.status = 'success';
            chunk.progress = 100;
          }
        }

        task.uploadBytes = task.chunks
          .filter((chunk) => chunk.status === 'success')
          .reduce((total, chunk) => total + chunk.size, 0);

        task.progress = task.size === 0
          ? 100
          : Math.round((task.uploadBytes / task.size) * 100);

        task.updatedAt = Date.now();

        await this.options.persistence?.saveTask(task);
    };

    // 重置上传中的分片状态
    private resetUploadingChunks(task: UploadTask) {
        for (const chunk of task.chunks) {
          if (chunk.status === 'uploading') {
            chunk.status = 'pending';
            chunk.progress = 0;
          }
        }
    }


    // 重新计算任务进度
    private recalculateTaskProgress(task: UploadTask) {
        task.uploadBytes = task.chunks
          .filter((chunk) => chunk.status === 'success')
          .reduce((total, chunk) => total + chunk.size, 0);

        task.progress = task.size === 0
          ? 100
          : Math.round((task.uploadBytes / task.size) * 100);
    }

    // 运行上传任务
    private async runTask(task:UploadTask) {
        const taskId = task.id;

        task.status = 'uploading';
        task.updatedAt = Date.now();

        this.setTaskStatus(task, 'uploading');
    
        try {
          if (!task.remoteTaskId) {
            const { remoteTaskId, uploadChunkIndexes } =
              await this.options.adapter.createRemoteTask(task);

            task.remoteTaskId = remoteTaskId;

            if (uploadChunkIndexes?.length) {
              const uploadedSet = new Set(uploadChunkIndexes);
            
              for (const chunk of task.chunks) {
                if (uploadedSet.has(chunk.index)) {
                  chunk.status = 'success';
                  chunk.progress = 100;
                }
              }
          
              this.recalculateTaskProgress(task);
            }
        
            await this.options.persistence?.saveTask(task);
          }
      
          await runTaskChunks(task, {
            adapter: this.options.adapter,
            retry: this.options.retry! as RetryOptions,
            chunkConcurrency: this.options.concurrency?.chunk ?? 2,
            createController: () => {
              const controller = new AbortController();
            
              if (!this.abortControllers.has(task.id)) {
                this.abortControllers.set(task.id, new Set());
              }
          
              this.abortControllers.get(task.id)!.add(controller);
          
              return controller;
            },
            onChunkProgress: (task) => {
              this.recalculateTaskProgress(task);
            
              this.events.emit('task:progress', {
                taskId: task.id,
                progress: task.progress,
                uploadBytes: task.uploadBytes,
              });
          
              void this.options.persistence?.saveTask(task);
            },
            onChunkError: (task, error) => {
              this.events.emit('chunk:error', {
                taskId: task.id,
                error,
              });
            },
          });
      
          if (task.status as UploadTask['status'] === 'paused' || task.status as UploadTask['status'] === 'canceled') {
            return;
          }
      
          await this.options.adapter.completeTask(task);
      
          task.status = 'success';
          task.progress = 100;
          task.updatedAt = Date.now();
      
          await this.options.persistence?.removeTask(taskId);
      
          this.setTaskStatus(task, 'success');
          
        } catch (error) {
          if (task.status as UploadTask['status'] === 'paused' || task.status as UploadTask['status'] === 'canceled') {
            return;
          }
          
          const normalizedError = normalizeError(error);

          task.status = 'error';
          task.updatedAt = Date.now();
      
          await this.options.persistence?.saveTask(task);
      
           this.events.emit('task:error', {
             taskId,
            error: normalizedError,
          });   
        }
    }

    // 添加文件任务
    async addFile(file:File){
       const fingerprint = this.options.fingerprint
        ? await this.options.fingerprint(file)
        : await createFileFingerprint(file);
       // 查找已有任务
       const existing = this.store.getAll().find((t) => t.fingerprint === fingerprint);
       if(existing){
           return existing;
       }
       if(this.options.persistence){
            const task = await this.options.persistence.getTasks();
            const matched = task.find(
                (t) => t.fingerprint === fingerprint,
            );  
            if (matched) {
                // ⚠️ 用新的 File 替换（非常关键）
                matched.file = file;

                // 放回 store
                this.store.add(matched);

                this.events.emit('task:restored', {
                  task: matched,
                });

                return matched;
            }
       }
       const taskId = createTaskId();
       const chunks = createChunks(taskId,file,this.options.chunkSize);

       const task: UploadTask = {
           id:taskId,
           file,
           fingerprint,
           name:file.name,
           size:file.size,
           progress:0,
           uploadBytes:0,
           chunkSize:this.options.chunkSize,
           chunks,
           status:'pending',
           createdAt:Date.now(),
           updatedAt:Date.now(),
       }

       this.store.add(task);
       await this.options.persistence?.saveTask(task);
       this.events.emit('task:added', { task });
       return task;
    }
    
    async addFiles(files: File[] | FileList) {
        const list = Array.from(files);
        return Promise.all(list.map((file) => this.addFile(file)));
    }

    getTask(taskId:string){
        return this.store.get(taskId);
    }

    getTasks(){
        return this.store.getAll();
    }

    on<K extends keyof UploadEventMap>(
      event: K,
      handler: (payload: UploadEventMap[K]) => void,
    ) {
      this.events.on(event, handler);
    }
    
    off<K extends keyof UploadEventMap>(
      event: K,
      handler: (payload: UploadEventMap[K]) => void,
    ) {
      this.events.off(event, handler);
    }

    // 开始上传任务
    async start(taskId:string){
        const task = this.store.get(taskId);
        if(!task){
            throw new UpxchunkError(
                'TASK_NOT_FOUND',
                `Task not found: ${taskId}`,
            );
        }
        await this.runTask(task);
    }

    // 开始上传所有任务
    async startAll(){
        const tasks = this.store
        .getAll()
        .filter((task) =>
          task.status === 'pending' ||
          task.status === 'paused' ||
          task.status === 'error'
        );

        const taskConcurrency = this.options.concurrency?.task ?? 2;
        let cursor = 0;

        const runNext = async (): Promise<void> => {
          const task = tasks[cursor];
          cursor += 1;
        
          if (!task) {
            return;
          }
      
          await this.runTask(task);
          await runNext();
        };
    
        const workers = Array.from(
          { length: Math.min(taskConcurrency, tasks.length) },
          () => runNext(),
        );
    
        await Promise.all(workers);
    
        this.events.emit('queue:idle', {});
    }

    // 暂停上传任务
    pause(taskId:string){
        const task = this.store.get(taskId);
        if(!task){
            return
        }

        task.status ='paused'
        task.updatedAt = Date.now();
        this.resetUploadingChunks(task);

        // 暂停上传任务，删除所有AbortController
        this.abortControllers.get(taskId)?.forEach(controller=>controller.abort());
        this.abortControllers.delete(taskId);

        // 保存暂停任务的状态
        void this.options.persistence?.saveTask(task);
        this.setTaskStatus(task, 'paused');
    }

    // 继续上传任务
    resume(taskId:string){
        return this.start(taskId);
    }

    // 取消上传任务
    cancel(taskId:string){
        const task = this.store.get(taskId);
        if(!task){
            return
        }
        task.status ='canceled'
        task.updatedAt = Date.now();

        // 取消上传任务，删除所有AbortController
        this.abortControllers.get(taskId)?.forEach(controller=>controller.abort());
        this.abortControllers.delete(taskId);

        // 保存取消任务的状态
        void this.options.persistence?.saveTask(task);
        this.setTaskStatus(task, 'canceled');
    }

    // 恢复上传任务
    async restore(options?: { autoResume?: boolean }) {
        if (!this.options.persistence) {
          return [];
        }

        const tasks = await this.options.persistence.getTasks();

        for (const task of tasks) {
            if (task.status === 'uploading') {
              task.status = 'paused';
              task.updatedAt = Date.now();
            }
              // 同步任务状态与远程状态
            await this.syncTaskWithRemoteState(task);
            this.store.add(task);
            this.events.emit('task:restored', {
              task,
            });

            // 自动恢复上传任务
            if (
              options?.autoResume &&
              task.status !== 'success' &&
              task.status !== 'canceled'
            ) {
              void this.start(task.id);
            }
        }

        return tasks;
    }


}