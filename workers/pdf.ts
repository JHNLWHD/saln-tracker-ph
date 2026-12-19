export type Assets = Pick<typeof globalThis, 'fetch'>;
export type Pdf = { size: number; digest: string; chunks: { path: string; size: number }[] };

// Provided by workerd. A normal ReadableStream would drop Content-Length.
declare const FixedLengthStream: new (length: number) => TransformStream<Uint8Array, Uint8Array>;

// Stream the original PDF, including byte ranges spanning multiple assets.
export async function servePdf(request: Request, assets: Assets, { size, digest, chunks }: Pdf) {
  if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  const etag = '"' + digest + '"';
  const headers = new Headers({
    'Content-Type': 'application/pdf', 'Accept-Ranges': 'bytes', ETag: etag,
    'Cache-Control': 'public, max-age=0, must-revalidate', 'X-Content-Type-Options': 'nosniff',
  });
  if (request.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers });
  const validator = request.headers.get('If-Range');
  const match = (!validator || validator === etag) && /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') || '');
  let start = 0, end = size - 1;
  if (match && (match[1] || match[2])) {
    start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    if (match[1] && match[2]) end = Math.min(end, Number(match[2]));
    if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  }
  const status = headers.has('Content-Range') ? 206 : 200;
  headers.set('Content-Length', String(end - start + 1));
  if (request.method === 'HEAD') return new Response(null, { status, headers });

  const parts: { body: ReadableStream<Uint8Array>; position: number; from: number; to: number }[] = [];
  let offset = 0;
  for (const chunk of chunks) {
    const from = Math.max(start - offset, 0), to = Math.min(end - offset, chunk.size - 1);
    offset += chunk.size;
    if (from > to) continue;
    const response = await assets.fetch(new URL(chunk.path, request.url), { headers: { Range: `bytes=${from}-${to}` } });
    if (!response.ok || !response.body) return new Response('PDF unavailable', { status: 503 });
    parts.push({ body: response.body, position: response.status === 206 ? from : 0, from, to });
  }

  const stream = new FixedLengthStream(end - start + 1);
  const writer = stream.writable.getWriter();
  async function send() {
    for (const part of parts) {
      // Local asset servers may ignore Range and send the entire part.
      let position = part.position;
      const reader = part.body.getReader();
      try {
        while (position <= part.to) {
          const { value, done } = await reader.read();
          if (done) throw new Error('Truncated PDF part');
          if (position + value.length > part.from) {
            await writer.write(value.subarray(Math.max(0, part.from - position), part.to + 1 - position));
          }
          position += value.length;
        }
      } finally {
        await reader.cancel();
      }
    }
    await writer.close();
  }
  void send().catch(error => writer.abort(error));
  return new Response(stream.readable, { status, headers });
}
