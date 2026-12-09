import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { connectArchive } from '../app/db/client.server';
import { writeDatabaseConfig } from '../app/db/cli';
import { applyLegacySourceLinks, validateLegacySourceLinkManifest } from '../app/db/legacy-source-links.server';

export async function runLegacySourceLinkImport(args = process.argv.slice(2), env = process.env) {
  const [file, ...options] = args;
  if (!file || file.startsWith('--')) throw new Error('Usage: archive:import-legacy-source-links -- manifest.json [--environment local|staging]');
  const config = writeDatabaseConfig(options, env);
  const manifest = validateLegacySourceLinkManifest(JSON.parse(await readFile(file, 'utf8')));
  const { client, db } = connectArchive(config);
  try { return await applyLegacySourceLinks(db, manifest); }
  finally { client.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runLegacySourceLinkImport().then(result => console.log(JSON.stringify(result))).catch(error => { console.error(error.message); process.exitCode = 1; });
}
