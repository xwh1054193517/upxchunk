async function hashBlob(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));

  return hashArray
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export async function createFileFingerprint(
  file: File,
  sampleSize = 1024 * 1024,
): Promise<string> {
  
    // 取文件头和尾
  const firstChunk = file.slice(0, Math.min(sampleSize, file.size));
  const lastChunk = file.slice(Math.max(file.size - sampleSize, 0), file.size);

  const [firstHash, lastHash] = await Promise.all([
    hashBlob(firstChunk),
    hashBlob(lastChunk),
  ]);

  return [
    file.name,
    file.size,
    file.lastModified,
    firstHash,
    lastHash,
  ].join('_');
}