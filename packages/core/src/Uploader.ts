import { createChunks } from "./ChunkFactory";
import { EventBus } from "./EventBus";
import { TaskStore } from "./TaskStore";
import { CreateUploaderOptions, UploadTask } from "./type";



// 创建上传任务ID
function createTaskId(){
    return `task-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;
}

export class Uploader{
    private events = new EventBus();

    private store = new TaskStore();

    private options:CreateUploaderOptions;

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

    // 添加文件任务
    async addFile(file:File){
       const taskId = createTaskId();
       const chunks = createChunks(taskId,file,this.options.chunkSize);

       const task: UploadTask = {
           id:taskId,
           file,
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
       this.events.emit('task:add',{task});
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

    on(event:string,handler:(payload:unknown)=>void){
        this.events.on(event,handler);
    }

    off(event:string,handler:(payload:unknown)=>void){
        this.events.off(event,handler);
    }

    // 开始上传任务
    async start(taskId:string){
        const task = this.store.get(taskId);
        if(!task){
            return
        }
        task.status ='uploading'
        task.updatedAt = Date.now();

        this.events.emit('task:status-change',{
            taskId,
            next:task.status,
        });
    }

    // 开始上传所有任务
    async startAll(){
        const tasks = this.store.getAll();
        await Promise.all(tasks.map(task=>this.start(task.id)));
    }

    // 暂停上传任务
    pause(taskId:string){
        const task = this.store.get(taskId);
        if(!task){
            return
        }
        task.status ='paused'
        task.updatedAt = Date.now();

        this.events.emit('task:paused',{
            taskId,
            next:task.status,
        });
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

        this.events.emit('task:cancel',{
            taskId,
            next:task.status,
        });
    }
}