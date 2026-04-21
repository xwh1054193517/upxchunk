import type { TaskPersistence, UploadTask } from '@upxchunk/core';


const DB_NAME = 'upxchunk';
const STORE_NAME = 'upxtasks';
const DB_VERSION = 1;

// 打开数据库连接
function openDb():Promise<IDBDatabase> {
    return new Promise((resolve,reject)=>{
        const request = indexedDB.open(DB_NAME,DB_VERSION);
        
        // 数据库升级时创建对象存储
        // 用于存储上传任务
        request.onupgradeneeded =()=>{
            const db = request.result;

            // 如果对象存储不存在，创建它
            // 主键为任务ID
            // 上传任务对象包含任务ID、上传分片索引、是否完成等信息
            if(!db.objectStoreNames.contains(STORE_NAME)){
                db.createObjectStore(STORE_NAME,{keyPath:'id'});
            }
        }
        request.onsuccess =()=>{
            resolve(request.result);
        }
        request.onerror =()=>{
            reject(request.error);
        }
    })
}

// 与对象存储交互的辅助函数
// 用于执行数据库操作
// 例如：添加、删除、查询等
async function withStore<T>(
    mode: IDBTransactionMode,
    callback: (store: IDBObjectStore)=>Promise<T> | T
):Promise<T> {
    const db = await openDb();

    return new Promise((resolve,reject)=>{
        // 开启数据库事务
        // 用于执行数据库操作
        // 例如：添加、删除、查询等
        // 事务模式：读写（readwrite）
        // 用于执行写入操作
        // 例如：添加、删除、更新等
        const tx = db.transaction([STORE_NAME],mode);
        
        const store = tx.objectStore(STORE_NAME);
        
        Promise.resolve(callback(store)).then(resolve).catch(reject);

        tx.onerror =()=>{
            reject(tx.error);
        }
    })
}


export function createIndexedDbTaskPersistence():TaskPersistence {
    return {
        // 保存一个上传任务
        async saveTask(task:UploadTask){
            await withStore('readwrite',store=>{
                store.put(task);
            });
        },
        // 获取一个上传任务
        async getTask(taskId:string){
            return await withStore('readonly',store=>{
                return new Promise<UploadTask | null>((resolve,reject)=>{
                    // 从对象存储中获取上传任务
                    // 如果任务存在，返回任务对象
                    // 如果任务不存在，返回null
                    const request = store.get(taskId) as IDBRequest<UploadTask | null>;
                    request.onsuccess =()=>{
                        resolve(request.result ?? null);
                    }
                    request.onerror =()=>{
                        reject(request.error);
                    }
                });
            });
        },

        // 获取所有上传任务
        async getTasks(){
            return withStore('readonly',store=>{
                return new Promise<UploadTask[]>((resolve,reject)=>{
                    const request = store.getAll();
                    request.onsuccess =()=>{
                        resolve(request.result ?? null);
                    }
                    request.onerror =()=>{
                        reject(request.error);
                    }
                })
            });
        },

        async removeTask(taskId:string){
            await withStore('readwrite',store=>{
                store.delete(taskId);
            });
        },

        async clear(){
            await withStore('readwrite',store=>{
                store.clear();
            });
        }
    }
}
