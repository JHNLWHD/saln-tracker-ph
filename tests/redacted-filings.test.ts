import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { previewProfiles } from '../app/archive/preview-filings.server';
import filings from '../app/archive/redacted-filings.json';
import { LegacyPersonProfile } from '../app/components/LegacyRecords';
import Resources from '../app/routes/resources';
import baseline from './fixtures/legacy-public-2026-10-18.json';

test('Each profile offers its redacted download with separate source and copy hashes', async () => {
  const html = renderToStaticMarkup(createElement(StaticRouter, { location: '/resources' }, createElement(Resources)));
  assert.doesNotMatch(html, /href="\/saln\//);
  const profiles = previewProfiles(baseline.profiles);
  assert.deepEqual(previewProfiles(profiles), profiles);
  const paths = (await readdir('public/saln/redacted')).map(name => '/saln/redacted/' + name);
  assert.deepEqual(paths.sort(), filings.map(item => item.path).sort());
  const originals = new Set(filings.map(item => item.originalSha256));
  for (const filing of filings) {
    const matches = profiles.filter(profile => profile.id === filing.profileId);
    assert.equal(matches.length, 1);
    const profile = matches[0];
    const entries = profile.saln_records.filter(row => row.year === filing.year);
    assert.equal(entries.length, 1);
    const entry = entries[0];
    assert.equal(Math.round((entry.total_assets! - entry.total_liabilities!) * 100), Math.round(entry.net_worth! * 100));
    const html = renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile })));
    assert.doesNotMatch(html, /The profile lists/);
    assert.equal(html.split('href="' + filing.source + '"').length, 2);
    const bytes = await readFile('public' + filing.path);
    const hash = createHash('sha256').update(bytes).digest('hex');
    assert.equal(hash, filing.sha256);
    assert.ok(!originals.has(hash));
    assert.match(filing.originalSha256, /^[a-f0-9]{64}$/);
    for (const text of [filing.originalSha256, hash, `href="${filing.source}"`, `href="${filing.path}" download`]) {
      assert.ok(html.includes(text), text);
    }
  }
});

test('a redacted scan matches a single entry by profile ID and year, with its original citation intact', () => {
  const profile: import("../app/db/legacy.server").LegacyProfile = structuredClone(baseline.profiles[0]);
  profile.id = 'antonio-trillanes-iv';
  profile.saln_records.splice(1);
  const record = profile.saln_records[0];
  record.year = 2015;
  record.net_worth = 5984089.23;
  record.source_url = 'https://example.org/report';
  const render = () => renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile })));
  const html = render();
  assert.match(html, /Preview redacted PDF/);
  assert.ok(html.includes('href="/saln/redacted/antonio-trillanes-iv-2015.pdf"'));
  assert.ok(html.includes('href="https://example.org/report"'));
  assert.ok(html.includes('₱5,984,089.77'));
  profile.id = 'another-person';
  assert.doesNotMatch(render(), /Download redacted PDF/);
  profile.id = 'antonio-trillanes-iv';
  record.year = 2014;
  assert.doesNotMatch(render(), /Download redacted PDF/);
  record.year = 2015;
  profile.saln_records.push(record);
  assert.doesNotMatch(render(), /Download redacted PDF/);
});
