import { CreateUploaderOptions } from "./type";
import { Uploader } from "./Uploader";

// 后续更容易扩展

// 以后如果要在这里做：

// 默认配置注入
// 环境检查
// dev warning
// adapter 校验
export function createUploader(options:CreateUploaderOptions){
    return new Uploader(options);
}