import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfigFromFile } from 'vite';
import baseline from './fixtures/legacy-public-2026-10-18.json';
import { loader as home } from '../app/routes/home';
import { loader as official } from '../app/routes/official.$slug';
import { readLegacyRecords } from '../app/db/legacy.server';
import { routeArgs } from './route-args';

test('the configured local preview shows all saved Home and profile records without a database', async () => {
  const settings = { ARCHIVE_ENVIRONMENT: 'preview', ARCHIVE_ADAPTER: 'local', TURSO_DATABASE_URL: undefined };
  const saved = Object.fromEntries(Object.keys(settings).map(key => [key, process.env[key]]));
  for (const [key, value] of Object.entries(settings)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
  try {
    const listing = await (await home(routeArgs({ request: new Request('http://localhost/'), params: {}, context: {} }, '/'))).data.records;
    assert.ok(listing.legacy, 'The configured preview must load the saved public records');
    assert.deepEqual(listing.legacy, { capturedAt: baseline.capturedAt, profiles: baseline.profiles });
    assert.equal(listing.legacy.profiles.length, 49);
    assert.equal(listing.legacy.profiles.reduce((count, profile) => count + profile.saln_records.length, 0), 129);
    for (const profile of baseline.profiles) {
      const { data: record } = await official(routeArgs({ request: new Request(`http://localhost/official/${profile.id}`), params: { slug: profile.id }, context: {} }, '/official/:slug'));
      assert.deepEqual(record.legacy, profile);
    }
    listing.legacy.profiles[0].saln_records[0].net_worth = -123;
    assert.deepEqual(await readLegacyRecords(), { capturedAt: baseline.capturedAt, profiles: baseline.profiles });
    process.env.ARCHIVE_ENVIRONMENT = 'production';
    assert.equal(await readLegacyRecords(), null, 'The local adapter outside preview does not serve the saved data');
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

async function definesFor(env: Record<string, string | undefined>) {
  const keys = ['CONTEXT', 'ARCHIVE_ENVIRONMENT', 'ARCHIVE_ADAPTER'];
  const saved = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  for (const key of keys) { const value = env[key]; if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  try {
    const loaded = await loadConfigFromFile({ command: 'build', mode: 'production' }, new URL('../vite.config.ts', import.meta.url).pathname);
    return (loaded?.config.define ?? {}) as Record<string, string>;
  } finally {
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  }
}

test('a Netlify PR preview without Archive settings is built to use the saved public copy', async () => {
  const preview = await definesFor({ CONTEXT: 'deploy-preview' });
  assert.equal(preview['process.env.ARCHIVE_ENVIRONMENT'], '"preview"');
  assert.equal(preview['process.env.ARCHIVE_ADAPTER'], '"local"');
  for (const other of [{ CONTEXT: 'production' }, { CONTEXT: 'branch-deploy' }, { CONTEXT: 'deploy-preview', ARCHIVE_ADAPTER: 'turso' }, {}]) {
    const defined = await definesFor(other);
    assert.ok(!('process.env.ARCHIVE_ENVIRONMENT' in defined) && !('process.env.ARCHIVE_ADAPTER' in defined), JSON.stringify(other));
  }
});

test('Home search finds agencies by short name in the saved preview data', async () => {
  const saved = [process.env.ARCHIVE_ENVIRONMENT, process.env.ARCHIVE_ADAPTER];
  process.env.ARCHIVE_ENVIRONMENT = 'preview';
  process.env.ARCHIVE_ADAPTER = 'local';
  try {
    const find = async (q: string) => (await (await home(routeArgs({ request: new Request(`http://localhost/?q=${encodeURIComponent(q)}`), params: {}, context: {} }, '/'))).data.records).legacy?.profiles.map((profile: { id: string }) => profile.id) ?? [];
    for (const [short, full, count] of [['comelec', 'Commission on Elections', 7], ['COA', 'Commission on Audit', 3], ['csc', 'Civil Service Commission', 5], ['CHR', 'Commission on Human Rights', 1]] as const) {
      const ids = await find(short);
      assert.equal(ids.length, count, short);
      assert.deepEqual(ids, await find(full), short);
    }
    assert.equal((await find('senator')).length, 27);
    assert.equal((await find('zzqx')).length, 0);
  } finally {
    for (const [key, value] of [['ARCHIVE_ENVIRONMENT', saved[0]], ['ARCHIVE_ADAPTER', saved[1]]] as const) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
