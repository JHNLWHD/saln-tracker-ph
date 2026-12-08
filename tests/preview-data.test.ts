import assert from 'node:assert/strict';
import test from 'node:test';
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
    const listing = await home(routeArgs({ request: new Request('http://localhost/'), params: {}, context: {} }, '/'));
    assert.ok(listing.legacy, 'The configured preview must load the saved public records');
    assert.deepEqual(listing.legacy, { capturedAt: baseline.capturedAt, profiles: baseline.profiles });
    assert.equal(listing.legacy.profiles.length, 49);
    assert.equal(listing.legacy.profiles.reduce((count, profile) => count + profile.saln_records.length, 0), 129);
    for (const profile of baseline.profiles) {
      const record = await official(routeArgs({ request: new Request(`http://localhost/official/${profile.id}`), params: { slug: profile.id }, context: {} }, '/official/:slug'));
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
