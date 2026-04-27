// 一个文件上传任务当前处于什么阶段
export type TaskStatus = 
  | 'pending'
  | 'preparing'
  | 'uploading'
  | 'paused'
  | 'success'
  | 'error'
  | 'canceled';

// 一个分片（chunk）的上传状态
export type ChunkStatus =
 | 'pending'
 | 'uploading'
 | 'success'
 | 'error';


// 上传分块
export interface UploadChunk {
  taskId: string;
  index: number;
  start: number;
  end: number;
  size: number;
  progress:number,
  status:ChunkStatus;
  retries:number;
}
// 一个文件的完整上传任务
export interface UploadTask {
    id:string;
    file:File;
    fingerprint:string;
    name:string;
    size:number;
    status:TaskStatus;
    progress:number;
    uploadBytes:number;
    chunkSize:number;
    chunks:UploadChunk[];
    createdAt:number;
    updatedAt:number;
    remoteTaskId?:string;
}
// 重试上传选项
export interface RetryOptions{
    // 最大重试次数
    maxRetries:number;
    // 基础延迟时间（毫秒）
    baseDelay:number;
    // 最大延迟时间（毫秒）
    maxDelay:number;
    // 重试策略
    // 'fixed' 固定延迟时间
    // 'exponential' 指数延迟时间
    strategy:'fixed'|'exponential';
}

// 并发上传选项
export interface ConcurrencyOptions{
    // 并发上传任务数
    task:number;
    // 并发上传分片数
    chunk:number;
}

// 上传适配器
export interface UploadAdapter {
    // 创建一个远程上传任务
    createRemoteTask(
        task:UploadTask
    ):Promise<{remoteTaskId:string,uploadChunkIndexes:number[]}>;

    // 上传一个分片（chunk）
    uploadChunk(
        task:UploadTask,
        chunk:UploadChunk,
        blob:Blob,
        signal?:AbortSignal
    ):Promise<{ etags?:string[]}>;

    // 完成一个上传任务
    completeTask(task:UploadTask):Promise<{fileId?:string,url?:string}>;
    
    // 获取一个上传任务的远程状态
       getRemoteTaskStatus(
        task:UploadTask
    ):Promise<{uploadChunkIndexes:number[];completed:boolean}>;
}


// 上传任务持久化接口
export interface TaskPersistence {
    // 保存一个上传任务
    saveTask(task:UploadTask):Promise<void>;
    
    // 获取一个上传任务
    getTask(taskId:string):Promise<UploadTask | null>;

    // 获取所有上传任务
    getTasks():Promise<UploadTask[]>;

    // 删除一个上传任务
    removeTask(taskId:string):Promise<void>;

    // 清空所有上传任务
    clear():Promise<void>;
}

// 创建一个上传器的选项
export interface CreateUploaderOptions {
    chunkSize:number;
    
    // 并发上传选项
    concurrency:Partial<ConcurrencyOptions>
    
    // 重试上传选项
    retry?:Partial<RetryOptions>;

    // 上传适配器
    adapter:UploadAdapter;

    // 上传任务持久化接口
    persistence?:TaskPersistence;

    // 文件指纹解析器
    // 用于生成文件的唯一标识符
    fingerprint?: FingerprintResolver;
}


export interface UploadEventMap {
  'task:added': {
    task: UploadTask;
  };

  'task:restored': {
    task: UploadTask;
  };

  'task:status-change': {
    taskId: string;
    prev: TaskStatus;
    next: TaskStatus;
  };

  'task:progress': {
    taskId: string;
    progress: number;
    uploadBytes: number;
  };

  'task:error': {
    taskId: string;
    error: unknown;
  };

  'task:paused': {
    taskId: string;
  };

  'task:canceled': {
    taskId: string;
  };

  'chunk:error': {
    taskId: string;
    chunkIndex?: number;
    error: unknown;
    retries?: number;
  };

  'queue:idle': {};
}

export type FingerprintResolver = (file: File) => Promise<string>;