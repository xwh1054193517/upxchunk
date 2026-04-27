import { copyFileSync, mkdirSync, existsSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const srcWorker = join(__dirname, 'src', 'worker.ts')
const distWorker = join(__dirname, 'dist', 'worker.ts')

existsSync(join(__dirname, 'dist')) || mkdirSync(join(__dirname, 'dist'), { recursive: true })
copyFileSync(srcWorker, distWorker)
console.log('Copied worker.ts to dist/')
