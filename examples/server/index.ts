import cors from 'cors';
import express from 'express';
import multer from 'multer';
import { mkdirSync, existsSync, writeFileSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

const PORT = 4000;
const UPLOAD_DIR = join(process.cwd(), 'tmp');

app.use(cors());
app.use(express.json());

if (!existsSync(UPLOAD_DIR)) {
  mkdirSync(UPLOAD_DIR, { recursive: true });
}

type UploadSession = {
  remoteTaskId: string;
  name: string;
  size: number;
  chunkSize: number;
  chunksDir: string;
};

const sessions = new Map<string, UploadSession>();

function createRemoteTaskId() {
  return `remote_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

app.post('/upload/init', (req, res) => {
  const { name, size, chunkSize } = req.body;

  const remoteTaskId = createRemoteTaskId();
  const chunksDir = join(UPLOAD_DIR, remoteTaskId);

  mkdirSync(chunksDir, { recursive: true });

  sessions.set(remoteTaskId, {
    remoteTaskId,
    name,
    size,
    chunkSize,
    chunksDir,
  });

  res.json({
    remoteTaskId,
    uploadedChunkIndexes: [],
  });
});

app.post('/upload/chunk', upload.single('file'), (req, res) => {
  const remoteTaskId = req.body.remoteTaskId;
  const chunkIndex = req.body.chunkIndex;

  if (!remoteTaskId || chunkIndex === undefined || !req.file) {
    res.status(400).json({ message: 'Invalid chunk upload request' });
    return;
  }

  const session = sessions.get(remoteTaskId);

  if (!session) {
    res.status(404).json({ message: 'Upload session not found' });
    return;
  }

  const chunkPath = join(session.chunksDir, `${chunkIndex}.chunk`);

  writeFileSync(chunkPath, req.file.buffer);

  res.json({
    etag: `${remoteTaskId}-${chunkIndex}`,
  });
});

app.post('/upload/complete', (req, res) => {
  const { remoteTaskId } = req.body;

  const session = sessions.get(remoteTaskId);

  if (!session) {
    res.status(404).json({ message: 'Upload session not found' });
    return;
  }

  const chunkFiles = readdirSync(session.chunksDir)
    .filter((file) => file.endsWith('.chunk'))
    .sort((a, b) => Number(a.split('.')[0]) - Number(b.split('.')[0]));

  const buffers = chunkFiles.map((file) => {
    return readFileSync(join(session.chunksDir, file));
  });

  const outputPath = join(UPLOAD_DIR, session.name);

  writeFileSync(outputPath, Buffer.concat(buffers));

  res.json({
    fileId: remoteTaskId,
    url: `/files/${session.name}`,
  });
});

app.get('/upload/state', (req, res) => {
  const remoteTaskId = String(req.query.remoteTaskId || '');

  const session = sessions.get(remoteTaskId);

  if (!session) {
    res.json({
      uploadedChunkIndexes: [],
    });
    return;
  }

  const uploadedChunkIndexes = readdirSync(session.chunksDir)
    .filter((file) => file.endsWith('.chunk'))
    .map((file) => Number(file.split('.')[0]));

  res.json({
    remoteTaskId,
    uploadedChunkIndexes,
    completed: false,
  });
});

app.listen(PORT, () => {
  console.log(`upxchunk mock server running at http://localhost:${PORT}`);
});