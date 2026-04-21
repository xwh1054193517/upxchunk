import type { UploadTask } from './type';

export class TaskStore{
    // 上传任务存储
    // 键：任务ID
    // 值：上传任务
    private tasks = new Map<string,UploadTask>();

    add(task:UploadTask){
        this.tasks.set(task.id,task);
    }

    get(taskId:string):UploadTask | undefined{
        return this.tasks.get(taskId);
    }

    getAll():UploadTask[]{
        return [...this.tasks.values()];
    }

    remove(taskId:string){
        this.tasks.delete(taskId);
    }

    clear(){
        this.tasks.clear();
    }
}