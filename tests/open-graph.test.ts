import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { legacyDirectoryFilters, legacyDirectoryOptions } from '../app/archive/legacy-directory';
import { meta as about } from '../app/routes/about';
import { meta as home } from '../app/routes/home';
import { meta as resources } from '../app/routes/resources';
import { meta as sourceTip } from '../app/routes/source-tip';
import { meta as design } from '../app/routes/design';
import { meta as notFound } from '../app/routes/$';

const location = { pathname: '/', search: '?utm_source=private', hash: '#private', key: 'test', state: null };
const legacy = { capturedAt: '2026-10-18', profiles: [] };
const legacyRecords = { legacy, options: legacyDirectoryOptions(legacy.profiles) };
const filters = legacyDirectoryFilters(new URLSearchParams());
const origin = 'https://saln.bettergov.ph';

test('public pages share their own title, description and clean destination with one large preview', () => {
  const pages = [
    ['/', home({ data: { query: '', filters, records: legacyRecords }, location })],
    ['/?view=reviewed', home({ data: { query: '', filters, records: { archive: { rosters: [], recentlyAdded: [] } } }, location: { ...location, search: '?view=reviewed&utm_source=private' } })],
    ['/about', about()],
    ['/resources', resources()],
  ] as const;
  for (const [path, tags] of pages) {
    const values = new Map<string, string>();
    for (const tag of tags) {
      const key = 'property' in tag ? tag.property : tag.name ?? 'title';
      assert.ok(!values.has(key), `Duplicate ${key} for ${path}`);
      values.set(key, tag.content ?? tag.title);
    }
    assert.equal(values.get('og:url'), origin + path);
    assert.equal(values.get('og:type'), 'website');
    assert.equal(values.get('og:site_name'), 'SALN Tracker PH');
    assert.equal(values.get('twitter:card'), 'summary_large_image');
    assert.equal(values.get('og:image:width'), '1200');
    assert.equal(values.get('og:image:height'), '630');
    assert.equal(values.get('og:image:type'), 'image/png');
    for (const prefix of ['og', 'twitter']) {
      assert.equal(values.get(prefix + ':title'), values.get('title'));
      assert.equal(values.get(prefix + ':description'), values.get('description'));
      assert.equal(values.get(prefix + ':image'), origin + '/saln-tracker-ph.png');
      assert.match(values.get(prefix + ':image:alt') ?? '', /SALN Tracker PH/);
    }
    assert.doesNotMatch(JSON.stringify(tags), /private/);
  }
});

test('the public PNG matches the declared image dimensions', async () => {
  const bytes = await readFile(new URL('../public/saln-tracker-ph.png', import.meta.url));
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16), 1200);
  assert.equal(bytes.readUInt32BE(20), 630);
});

test('search, private and noindex pages retain robots directives without previews', () => {
  const search = home({ data: { query: 'private', filters: { ...filters, q: 'private' }, records: legacyRecords }, location });
  const status = home({ data: { query: '', filters: { ...filters, status: 'active' }, records: legacyRecords }, location: { ...location, search: '?status=active' } });
  for (const [tags, robots] of [[search, 'noindex,follow'], [status, 'noindex,follow'], [sourceTip(), 'noindex,nofollow'], [design(), 'noindex'], [notFound(), 'noindex']] as const) {
    assert.ok(tags.some(tag => 'name' in tag && tag.name === 'robots' && tag.content === robots));
    assert.doesNotMatch(JSON.stringify(tags), /og:|twitter:/);
  }
});
