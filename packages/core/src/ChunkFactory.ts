import type { UploadChunk } from './type';

// 创建上传分块 - 只是计算 没有实际切分
export function createChunks(
   taskId:string,
   file:File,
   chunkSize:number,
): UploadChunk[] {
   const chunks:UploadChunk[] = [];
   let index = 0;
   
   for(let start = 0;start<file.size;start+=chunkSize){
    // 计算当前分块的结束位置
    // 如果当前分块的结束位置超过了文件的大小，就只取文件的大小
     const end = Math.min(start + chunkSize,file.size);
     chunks.push({
        taskId,
        index,
        start,
        end,
        size:end-start,
        progress:0,
        status:'pending',
        retries:0,
     });
     // 分块索引增加
     index++;
   }
   return chunks;
}