import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, stat, unlink, writeFile } from 'node:fs/promises';
import { join, sep } from 'node:path';
import type { Pdf } from '../workers/pdf';

const MiB = 1024 * 1024;

// Only split the client build copies. The original URLs and Git files stay intact.
export async function preparePdfs(buildDirectory: string) {
  const client = join(buildDirectory, 'client');
  const root = join(client, 'saln');
  const documents: Record<string, Pdf> = {};
  await mkdir(join(client, 'pdf-parts'), { recursive: true });
  for (const name of await readdir(root, { recursive: true })) {
    const file = join(root, name);
    if (!name.endsWith('.pdf') || (await stat(file)).size <= 25 * MiB) continue;
    const bytes = await readFile(file);
    const digest = createHash('sha256').update(bytes).digest('hex');
    const chunks: Pdf['chunks'] = [];
    for (let offset = 0; offset < bytes.length; offset += 16 * MiB) {
      const path = '/pdf-parts/' + digest + '-' + chunks.length;
      const chunk = bytes.subarray(offset, offset + 16 * MiB);
      await writeFile(join(client, path), chunk);
      chunks.push({ path, size: chunk.length });
    }
    documents['/saln/' + name.split(sep).map(encodeURIComponent).join('/')] = { size: bytes.length, digest, chunks };
    await unlink(file);
  }
  await writeFile(join(client, 'pdf-parts', 'index.json'), JSON.stringify(documents));
}
