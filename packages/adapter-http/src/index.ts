
import type {
  UploadAdapter,
  UploadChunk,
  UploadTask,
} from '@upxchunk/core';
import { UpxchunkError } from '@upxchunk/core';

export interface HttpAdapterOptions{
    createTask:string;
    uploadChunk:string;
    completeTask:string;
    getTaskStatus:string;
}

export function createHttpAdapter(options:HttpAdapterOptions): UploadAdapter{
    return {
        // 创建远程任务
        async createRemoteTask(task:UploadTask) {
            const res =  await fetch(options.createTask,{
                method:'POST',
                headers:{
                    'Content-Type':'application/json',
                },
                body:JSON.stringify({
                    name:task.name,
                    size:task.size,
                    chunkSize:task.chunkSize,
                }),
            }) 
            if(!res.ok){
                throw new UpxchunkError(
                    'CREATE_TASK_FAILED',
                    'Failed to create remote task',
                );
            }
            const data = await res.json()
            return data as {
                remoteTaskId: string;
                uploadChunkIndexes: number[];
            };
        },
    
        // 上传分块
        async uploadChunk(
            task:UploadTask,
            chunk:UploadChunk,
            blob:Blob,
            signal?:AbortSignal,
        ){
            const formData = new FormData();
            formData.append('remoteTaskId',task.id);
            formData.append('chunkIndex',chunk.index.toString());
            formData.append('blob',blob);

            const res = await fetch(options.uploadChunk,{
                method:'POST',
                body:formData,
                signal,
            })
             if (!res.ok) {
                throw new UpxchunkError(
                    'UPLOAD_CHUNK_FAILED',
                    `Failed to upload chunk ${chunk.index}`,
                );
            }

            return res.json();
        },

        // 完成任务 通知合成文件
        async completeTask(task:UploadTask){
            const res = await fetch(options.completeTask,{
                method:'POST',
                headers:{
                    'Content-Type':'application/json',
                },
                body:JSON.stringify({
                    remoteTaskId:task.remoteTaskId,
                }),
            })
             if (!res.ok) {
                throw new UpxchunkError(
                    'COMPLETE_TASK_FAILED',
                    'Failed to complete task',
                );
            }
            return res.json();
        },
        
        // 获取任务任务状态
        async getRemoteTaskStatus(task:UploadTask){
            if(!options.getTaskStatus){
                return { uploadChunkIndexes:[]}
            }
            // 构建URL
           const url = new URL(options.getTaskStatus,window.location.origin);
           // 添加查询参数
           // remoteTaskId 任务ID
           url.searchParams.set('remoteTaskId',task.remoteTaskId||'');

           const res = await fetch(url.toString());
           if (!res.ok) {
               throw new UpxchunkError(
                    'GET_REMOTE_STATE_FAILED',
                    'Failed to fetch remote task state',
                );
            }
            return res.json();
        },
    }

}