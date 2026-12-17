import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { LegacyDirectory, LegacyPersonProfile } from '../app/components/LegacyRecords';
import type { LegacyProfile } from '../app/db/legacy.server';
import baseline from './fixtures/legacy-public-2026-10-18.json';
import { auditTotals } from '../scripts/live-totals';

const profile: LegacyProfile = structuredClone(baseline.profiles[0]);
const entry = { ...profile.saln_records[0], year: 2015, source_url: 'https://example.org/report', total_assets: 10, total_liabilities: 0 };
const render = (child: React.ReactElement) => renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, child));

test('check each sourced entry separately, including repeated years and recorded zeroes', async () => {
  const person = { ...profile, saln_records: [
    entry,
    { ...entry, total_assets: null, total_liabilities: null },
    { ...entry, total_assets: null },
    { ...entry, total_liabilities: null },
    { ...entry, source_url: null, total_assets: null },
  ] };
  const home = render(createElement(LegacyDirectory, { data: { ...baseline, profiles: [person] } }));
  const page = render(createElement(LegacyPersonProfile, { profile: person }));
  const path = '/official/' + encodeURIComponent(person.id);
  const result = await auditTotals(async url => url === '/' ? home : page);
  assert.equal(result.entries, 5);
  assert.deepEqual(result.gaps, [
    path + '#legacy-entry-2 (2015) missing Total assets and Total liabilities',
    path + '#legacy-entry-3 (2015) missing Total assets',
    path + '#legacy-entry-4 (2015) missing Total liabilities',
  ]);
  await assert.rejects(auditTotals(async url => url === '/' ? home : ''), /entry count/);
  await assert.rejects(auditTotals(async () => 'Unavailable'), /directory/);
});
