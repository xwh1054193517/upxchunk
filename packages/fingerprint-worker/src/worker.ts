async function hashBlob(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));

  return hashArray
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

self.onmessage = async (event:MessageEvent) => {
    const { id, file, sampleSize } = event.data as {
       id: string;
       file: File;
       sampleSize: number;
    };

    try {
    const firstChunk = file.slice(0, Math.min(sampleSize, file.size));
    const lastChunk = file.slice(Math.max(file.size - sampleSize, 0), file.size);

    const [firstHash, lastHash] = await Promise.all([
      hashBlob(firstChunk),
      hashBlob(lastChunk),
    ]);

    const fingerprint = [
      file.name,
      file.size,
      file.lastModified,
      firstHash,
      lastHash,
    ].join('_');

    self.postMessage({
      id,
      ok: true,
      fingerprint,
    });
  } catch (error) {
    self.postMessage({
      id,
      ok: false,
      error: error instanceof Error ? error.message : 'Unknown worker error',
    });
  }
};