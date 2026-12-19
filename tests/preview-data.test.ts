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
    assert.equal(listing.legacy.capturedAt, baseline.capturedAt);
    for (const profile of baseline.profiles) {
      const shown: import("../app/db/legacy.server").LegacyProfile = listing.legacy.profiles.find(item => item.id === profile.id)!;
      assert.deepEqual({ ...shown, saln_records: shown.saln_records.slice(0, profile.saln_records.length) }, profile);
    }
    assert.equal(listing.legacy.profiles.length, 50);
    assert.equal(listing.legacy.profiles.reduce((count, profile) => count + profile.saln_records.length, 0), 134);
    for (const profile of listing.legacy.profiles) {
      const { data: record } = await official(routeArgs({ request: new Request(`http://localhost/official/${profile.id}`), params: { slug: profile.id }, context: {} }, '/official/:slug'));
      assert.deepEqual(record.legacy, profile);
    }
    const expected = structuredClone(listing.legacy);
    listing.legacy.profiles[0].saln_records[0].net_worth = -123;
    assert.deepEqual(await readLegacyRecords(), expected);
    process.env.ARCHIVE_ENVIRONMENT = 'production';
    assert.equal(await readLegacyRecords(), null, 'The local adapter outside preview does not serve the saved data');
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

async function definesFor(env: Record<string, string | undefined>) {
  const keys = ['WORKERS_CI_BRANCH', 'ARCHIVE_ENVIRONMENT', 'ARCHIVE_ADAPTER'];
  const saved = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  for (const key of keys) { const value = env[key]; if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  try {
    const loaded = await loadConfigFromFile({ command: 'build', mode: 'production' }, new URL('../vite.config.ts', import.meta.url).pathname);
    return (loaded?.config.define ?? {}) as Record<string, string>;
  } finally {
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  }
}

test('a Cloudflare preview build of a branch without Archive settings is built to use the saved public copy', async () => {
  const preview = await definesFor({ WORKERS_CI_BRANCH: 'feat/example' });
  assert.equal(preview['process.env.ARCHIVE_ENVIRONMENT'], '"preview"');
  assert.equal(preview['process.env.ARCHIVE_ADAPTER'], '"local"');
  for (const other of [{ WORKERS_CI_BRANCH: 'main' }, { WORKERS_CI_BRANCH: 'feat/example', ARCHIVE_ADAPTER: 'turso' }, {}]) {
    const defined = await definesFor(other);
    assert.ok(!('process.env.ARCHIVE_ENVIRONMENT' in defined) && !('process.env.ARCHIVE_ADAPTER' in defined), JSON.stringify(other));
  }
});
