import { routeArgs } from './route-args';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { LegacyDirectory, LegacyPersonProfile } from '../app/components/LegacyRecords';
import { connectArchive } from '../app/db/client.server';
import { migrateArchive } from '../scripts/migrate';
import { legacyCopySchema } from '../scripts/legacy-copy';
import { typedFirestoreValue } from '../scripts/legacy-capture';
import { closeArchive } from '../app/archive/archive.server';
import { exportPublicSnapshot } from '../app/archive/snapshot.server';
import { applyReviewedManifest } from '../app/db/manifests.server';
import type { LegacyProfile } from '../app/db/legacy.server';

test('legacy profiles without a stored slug keep their document ID routes and neighboring profiles', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'saln-legacy-slug-'));
  const url = `file:${join(directory, 'archive.db')}`, { client, db } = connectArchive({ url });
  const previous = { ARCHIVE_ADAPTER: process.env.ARCHIVE_ADAPTER, TURSO_DATABASE_URL: process.env.TURSO_DATABASE_URL, TURSO_AUTH_TOKEN: process.env.TURSO_AUTH_TOKEN };
  const documents = [
    { id: 'neighbor', path: 'officials/neighbor', data: typedFirestoreValue({ name: 'Neighbor', slug: 'neighbor-slug', saln_records: [] }) },
    { id: 'collision-neighbor', path: 'officials/collision-neighbor', data: typedFirestoreValue({ name: 'Stored slug matches another document ID', slug: 'fallback-0', saln_records: [] }) },
    ...['shared-one', 'shared-two'].map(id => ({ id, path: `officials/${id}`, data: typedFirestoreValue({ name: id, slug: 'shared-slug', saln_records: [] }) })),
    ...[undefined, null, ''].map((slug, index) => ({ id: `fallback-${index}`, path: `officials/fallback-${index}`, data: typedFirestoreValue({ name: `Fallback ${index}`, ...(slug === undefined ? {} : { slug }), saln_records: [] }) })),
  ];
  try {
    await migrateArchive(db);
    await client.executeMultiple(legacyCopySchema.join(';'));
    await client.execute({ sql: 'INSERT INTO legacy_firestore_captures VALUES (?, ?, ?, ?, ?, ?, ?)', args: ['a'.repeat(64), 'saln-tracker-ph', 'public_reader', '2026-10-18T00:00:00.000Z', documents.length, '{}', JSON.stringify(documents)] });
    Object.assign(process.env, { ARCHIVE_ADAPTER: 'turso', TURSO_DATABASE_URL: url }); delete process.env.TURSO_AUTH_TOKEN;
    const { loader: home } = await import('../app/routes/home');
    const { loader: person } = await import('../app/routes/official.$slug');
    const loaded = await home(routeArgs({ request: new Request('http://localhost/'), params: {}, context: {} }, '/'));
    assert.deepEqual(loaded.legacy?.profiles.map(row => [row.id, row.slug]), [['neighbor', 'neighbor-slug'], ['collision-neighbor', 'fallback-0'], ['shared-one', 'shared-slug'], ['shared-two', 'shared-slug'], ['fallback-0', 'fallback-0'], ['fallback-1', 'fallback-1'], ['fallback-2', 'fallback-2']]);
    for (const { id } of documents) {
      const result = await person(routeArgs({ request: new Request(`http://localhost/official/${id}`), params: { slug: id }, context: {} }, '/official/:slug'));
      assert.equal(result.legacy?.id, id);
    }
    await assert.rejects(person(routeArgs({ request: new Request('http://localhost/official/neighbor-slug?from=bookmark'), params: { slug: 'neighbor-slug' }, context: {} }, '/official/:slug')), error => error instanceof Response && error.status === 301 && error.headers.get('Location') === '/official/neighbor?from=bookmark');
    await assert.rejects(person(routeArgs({ request: new Request('http://localhost/official/shared-slug'), params: { slug: 'shared-slug' }, context: {} }, '/official/:slug')), error => error instanceof Response && error.status === 404);
  } finally {
    await closeArchive(); client.close();
    for (const [key, value] of Object.entries(previous)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
    await rm(directory, { recursive: true, force: true });
  }
});

test('unusable legacy public profiles stay isolated while the complete raw capture remains intact', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'saln-legacy-isolation-'));
  const url = `file:${join(directory, 'archive.db')}`, { client, db } = connectArchive({ url });
  const previous = { ARCHIVE_ADAPTER: process.env.ARCHIVE_ADAPTER, TURSO_DATABASE_URL: process.env.TURSO_DATABASE_URL, TURSO_AUTH_TOKEN: process.env.TURSO_AUTH_TOKEN };
  const documents = [
    ['healthy', { name: 'Healthy neighbor', slug: 'healthy', saln_records: [] }],
    ['nameless', { slug: 'nameless', saln_records: [] }],
    ['numeric-name', { name: 0, slug: 'numeric-name', saln_records: [] }],
    ['numeric-slug', { name: 'Numeric slug', slug: 0, saln_records: [] }],
    ['boolean-slug', { name: 'Boolean slug', slug: false, saln_records: [] }],
    ['opaque-slug', { name: 'Opaque slug', slug: { original: 'retained' }, saln_records: [] }],
    ['bad-record', { name: 'Unusable SALN entry', slug: 'bad-record', saln_records: [{ year: 'not-a-year' }] }],
  ].map(([id, value]) => ({ id, path: `officials/${id}`, data: typedFirestoreValue(value) }));
  const raw = JSON.stringify(documents);
  try {
    await migrateArchive(db); await client.executeMultiple(legacyCopySchema.join(';'));
    await client.execute({ sql: 'INSERT INTO legacy_firestore_captures VALUES (?, ?, ?, ?, ?, ?, ?)', args: ['a'.repeat(64), 'saln-tracker-ph', 'public_reader', '2026-10-18T00:00:00.000Z', documents.length, '{}', raw] });
    Object.assign(process.env, { ARCHIVE_ADAPTER: 'turso', TURSO_DATABASE_URL: url }); delete process.env.TURSO_AUTH_TOKEN;
    const { loader: home } = await import('../app/routes/home');
    const { loader: person } = await import('../app/routes/official.$slug');
    const loaded = await home(routeArgs({ request: new Request('http://localhost/'), params: {}, context: {} }, '/'));
    assert.deepEqual(loaded.legacy?.profiles.map(row => [row.id, row.slug]), [['healthy', 'healthy'], ['numeric-slug', 'numeric-slug'], ['boolean-slug', 'boolean-slug'], ['opaque-slug', 'opaque-slug']]);
    for (const id of ['healthy', 'numeric-slug', 'boolean-slug', 'opaque-slug']) {
      const result = await person(routeArgs({ request: new Request(`http://localhost/official/${id}`), params: { slug: id }, context: {} }, '/official/:slug'));
      assert.equal(result.legacy?.id, id);
    }
    await assert.rejects(person(routeArgs({ request: new Request('http://localhost/official/nameless'), params: { slug: 'nameless' }, context: {} }, '/official/:slug')), error => error instanceof Response && error.status === 404);
    assert.deepEqual((await client.execute('SELECT document_count, documents_json FROM legacy_firestore_captures')).rows, [{ document_count: 7, documents_json: raw }]);
  } finally {
    await closeArchive(); client.close();
    for (const [key, value] of Object.entries(previous)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
    await rm(directory, { recursive: true, force: true });
  }
});

test('legacy browsing groups current and former officials by branch with President and Vice President first', () => {
  const profile = (id: string, name: string, position: string, agency: string | null, status = 'active'): LegacyProfile => ({ id, slug: id, name, position, agency, status, term_start: null, term_end: null, saln_records: [] });
  const data = { capturedAt: '2026-10-18T00:00:00.000Z', profiles: [
    profile('commissioner', 'A commissioner', 'Commissioner, Commission on Audit', 'CONSTITUTIONAL_COMMISSION'),
    profile('commissioner-elections', 'B commissioner', 'Commissioner, Commission on Elections', 'CONSTITUTIONAL_COMMISSION'),
    profile('chair-z', 'Z chairperson', 'Chairman, Commission on Audit', 'CONSTITUTIONAL_COMMISSION'),
    profile('commissioner-z', 'Z commissioner', 'Commissioner, Commission on Audit', 'CONSTITUTIONAL_COMMISSION'),
    profile('chair-y', 'Y chairperson', 'Chairman, Commission on Audit', 'CONSTITUTIONAL_COMMISSION'),
    profile('vp', 'A vice president', 'Vice President', 'EXECUTIVE'),
    profile('former', 'A former president', 'Former President', 'EXECUTIVE', 'inactive'),
    profile('senator-z', 'Z senator', 'Senator', 'LEGISLATIVE'),
    profile('unknown', 'Another profile', 'Recorded position', null, 'unknown'),
    profile('president', 'Z president', 'President', 'EXECUTIVE'),
    profile('senator-b', 'B senator', 'Senator', 'LEGISLATIVE'),
  ] };
  const before = structuredClone(data);
  const html = renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyDirectory, { data })));
  assert.deepEqual([...html.matchAll(/<article[^>]*aria-label="([^"]+)"/g)].map(match => match[1]), ['Z president', 'A vice president', 'B senator', 'Z senator', 'Y chairperson', 'Z chairperson', 'A commissioner', 'Z commissioner', 'B commissioner', 'A former president', 'Another profile']);
  for (const heading of ['Current officials', 'Former officials', 'Executive Branch', 'Legislative Branch', 'Constitutional Commissions', 'Agency not recorded']) assert.ok(html.includes(heading), heading);
  assert.deepEqual(data, before, 'Display grouping must not change the preserved source data');
});

test('home, directory and profile expose every migrated record without promoting legacy totals into reviewed data', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'saln-legacy-display-'));
  const url = `file:${join(directory, 'archive.db')}`, { client, db } = connectArchive({ url });
  const prior = { ARCHIVE_ADAPTER: process.env.ARCHIVE_ADAPTER, TURSO_DATABASE_URL: process.env.TURSO_DATABASE_URL, TURSO_AUTH_TOKEN: process.env.TURSO_AUTH_TOKEN };
  const saln = { year: 2024, total_assets: 1375378062.74, total_liabilities: 0, net_worth: 1375378062.74, date_filed: '2025-04-29', status: 'submitted', source_url: 'https://example.org/source.pdf', source_description: 'Legacy source', assets: [{ description: 'Recorded item', value: 1375378062.74 }], liabilities: [] };
  const profile = { slug: 'short-slug', name: 'Legacy Person', position: 'Commissioner', agency: 'CONSTITUTIONAL_COMMISSION', status: 'active', saln_records: [saln, { ...saln, net_worth: 987.65, total_liabilities: null, source_url: 'javascript:alert(1)' }], privateContact: 'must-not-publish' };
  const documents = [
    { id: 'legacy-person', path: 'officials/legacy-person', data: typedFirestoreValue(profile) },
    { id: 'without-records', path: 'officials/without-records', data: typedFirestoreValue({ slug: 'without-records', name: 'Without records' }) },
    { id: 'opaque-records', path: 'officials/opaque-records', data: typedFirestoreValue({ slug: 'opaque-records', name: 'Opaque records', saln_records: { original: 'retained' } }) },
    { id: 'null-records', path: 'officials/null-records', data: typedFirestoreValue({ slug: 'null-records', name: 'Null records', saln_records: null }) },
  ];
  try {
    await migrateArchive(db);
    await applyReviewedManifest(db, { id: 'identities-legacy-display-test', version: 1, kind: 'identities', payload: {
      review: { reviewedAt: '2026-10-03', reviewedBy: 'Test review' },
      legacyPeople: [{ person: { id: 'person-canonical', slug: 'canonical-person', canonicalName: 'Canonical Test Name', nameVariants: [] }, identifiers: [], slugs: ['legacy-person', 'short-slug'], sourceUrl: 'https://example.org/legacy-person' }], matches: [], documents: [],
    } });
    const before = await exportPublicSnapshot(db);
    for (const sql of legacyCopySchema) await client.execute(sql);
    await client.execute({ sql: 'INSERT INTO legacy_firestore_captures VALUES (?, ?, ?, ?, ?, ?, ?)', args: ['a'.repeat(64), 'saln-tracker-ph', 'public_reader', '2026-10-03T00:00:00.000Z', documents.length, '{}', JSON.stringify(documents)] });
    await client.execute({ sql: 'INSERT INTO legacy_firestore_captures VALUES (?, ?, ?, ?, ?, ?, ?)', args: ['b'.repeat(64), 'saln-tracker-ph', 'public_reader', '2026-10-02T00:00:00.000Z', 1, '{}', JSON.stringify([{ ...documents[0], data: typedFirestoreValue({ ...profile, name: 'Old capture' }) }])] });
    Object.assign(process.env, { ARCHIVE_ADAPTER: 'turso', TURSO_DATABASE_URL: url }); delete process.env.TURSO_AUTH_TOKEN;
    const { loader: home } = await import('../app/routes/home');
    const { loader: people } = await import('../app/routes/people');
    const { loader: person, meta: profileMeta } = await import('../app/routes/official.$slug');
    const args = (path: string) => (routeArgs({ request: new Request(`http://localhost${path}`), params: {}, context: {} }, path.startsWith('/official/') ? '/official/:slug' : path.split('?')[0]));
    const homeData = await home(args('/'));
    const legacy = homeData.legacy;
    assert.ok(legacy, 'Home must expose the migrated data instead of only the reviewed subset');
    assert.equal(legacy.profiles.length, 4);
    assert.deepEqual(legacy.profiles.slice(1).map(row => row.saln_records.length), [0, 0, 0]);
    assert.equal(legacy.profiles[0].saln_records.length, 2, 'Same-year entries must remain distinct');
    assert.equal(legacy.profiles[0].name, 'Legacy Person', 'Only the latest capture is displayed');
    assert.deepEqual(legacy.profiles[0].saln_records.map(row => row.net_worth), [1375378062.74, 987.65]);
    assert.ok(!JSON.stringify(homeData).includes('must-not-publish'));
    const listing = await home(args('/?q=Commissioner'));
    assert.equal(listing.legacy?.profiles.length, 1);
    assert.equal((await home(args('/?q=absent'))).legacy?.profiles.length, 0);
    for (const [path, target] of [['/people', '/'], ['/people?q=Commissioner', '/?q=Commissioner'], ['/people?q=Legacy+Person', '/?q=Legacy+Person']]) await assert.rejects(people(args(path)), error => error instanceof Response && error.status === 301 && error.headers.get('Location') === target);
    assert.equal((await people(args('/people?view=reviewed'))).directory?.total, 0);
    for (const path of ['/people?q=a&q=b', '/people?amount=1', '/people?view=unknown']) await assert.rejects(people(args(path)), error => error instanceof Response && error.status === 400);
    for (const path of ['/?q=a&q=b', '/?q=' + 'a'.repeat(129), '/?view=unknown', '/?view=reviewed&view=reviewed']) await assert.rejects(home(args(path)), error => error instanceof Response && error.status === 400);
    await assert.rejects(home(args('/?q=Legacy&view=reviewed')), error => error instanceof Response && error.status === 302 && error.headers.get('Location') === '/people?q=Legacy&view=reviewed');
    const detail = await person({ ...args('/official/legacy-person'), params: { slug: 'legacy-person' } });
    assert.deepEqual(detail.legacy?.saln_records, legacy.profiles[0].saln_records);
    assert.ok(detail.legacy);
    const metadata = profileMeta({ data: detail });
    assert.ok(metadata.some(tag => 'content' in tag && tag.content?.includes('SALN entries')));
    assert.ok(!metadata.some(tag => 'content' in tag && /Archive|Source Documents|Original tracker data/.test(tag.content ?? '')));
    await assert.rejects(person({ ...args('/official/short-slug?source=legacy'), params: { slug: 'short-slug' } }), error => error instanceof Response && error.status === 301 && error.headers.get('Location') === '/official/legacy-person?source=legacy');
    await assert.rejects(person({ ...args('/official/canonical-person'), params: { slug: 'canonical-person' } }), error => error instanceof Response && error.status === 301 && error.headers.get('Location') === '/official/legacy-person');
    const render = (child: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, child));
    const listingHtml = render(createElement(LegacyDirectory, { data: legacy }));
    assert.doesNotMatch(listingHtml, /Original tracker data|Browse the reviewed|[?&]view=reviewed/, 'Default browsing must not ask visitors to choose a data mode');
    assert.doesNotMatch(listingHtml, /awaiting review/);
    assert.match(listingHtml, /₱1,375,378,062\.74/);
    assert.match(listingHtml, /₱987\.65/);
    assert.match(listingHtml, /href="\/official\/legacy-person"/);
    assert.doesNotMatch(listingHtml, /href="\/official\/short-slug"/);
    assert.doesNotMatch(listingHtml, /Totals not transcribed|Old capture/);
    assert.equal((listingHtml.match(/No SALN entries recorded/g) ?? []).length, 3);
    for (const id of ['without-records', 'opaque-records', 'null-records']) {
      const detail = await person({ ...args(`/official/${id}`), params: { slug: id } });
      assert.ok(detail.legacy);
      assert.equal(detail.legacy.id, id);
      assert.deepEqual(detail.legacy.saln_records, []);
    }
    assert.match(listingHtml, /<form[^>]*action="\/"/);
    const searchHtml = render(createElement(LegacyDirectory, { data: listing.legacy!, query: listing.query }));
    assert.match(searchHtml, /<details[^>]*open=""/, 'Search results must expand their matching branch');
    const detailHtml = render(createElement(LegacyPersonProfile, { profile: detail.legacy }));
    assert.equal((detailHtml.match(/id="legacy-entry-/g) ?? []).length, 2);
    assert.match(detailHtml, /Recorded item/);
    assert.match(detailHtml, /href="https:\/\/example\.org\/source\.pdf"/);
    assert.match(detailHtml, /Not recorded/);
    assert.doesNotMatch(detailHtml, /href="javascript:|must-not-publish/);
    for (const source of ['/saln/legacy.pdf', '/saln/legacy copy.pdf#page=2']) {
      const html = render(createElement(LegacyPersonProfile, { profile: { ...detail.legacy, saln_records: [{ ...detail.legacy.saln_records[0], source_url: source }] } }));
      assert.ok(html.includes(`href="${source}"`), 'Root-relative copies must remain clickable');
    }
    for (const source of ['//outside.example/source.pdf', '/\\outside.example/source.pdf', '/\n/outside.example/source.pdf', 'javascript:alert(1)', 'data:text/html,hello', 'https://user:password@example.org/source.pdf']) {
      const html = render(createElement(LegacyPersonProfile, { profile: { ...detail.legacy, saln_records: [{ ...detail.legacy.saln_records[0], source_url: source }] } }));
      assert.doesNotMatch(html, /View source/, 'Unsafe source references must remain plain text');
    }
    const reviewed = await person({ ...args('/official/canonical-person?view=reviewed'), params: { slug: 'canonical-person' } });
    assert.equal(reviewed.person?.person.eligibility, 'unverified');
    assert.deepEqual(reviewed.person?.financialSummaries, []);
    assert.equal((await exportPublicSnapshot(db)).snapshotJson, before.snapshotJson);
  } finally {
    await closeArchive(); client.close();
    for (const [key, value] of Object.entries(prior)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    await rm(directory, { recursive: true, force: true });
  }
});

test('legacy totals and items format fractional-cent and large finite amounts', () => {
  const render = (child: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, child));
  for (const [value, expected] of [[1.005, '₱1.01'], [-1.005, '-₱1.01'], [1e21, '₱1,000,000,000,000,000,000,000.00']] as const) {
    const profile = {
      id: 'currency-fixture', slug: 'currency-fixture', name: 'Currency fixture', position: null, agency: null,
      status: null, term_start: null, term_end: null,
      saln_records: [{ year: 2024, total_assets: value, total_liabilities: value, net_worth: value,
        date_filed: null, status: null, source_url: null, source_description: null,
        assets: [{ description: 'Asset', value, source: null }], liabilities: [{ creditor: 'Creditor', nature: 'Liability', balance: value }],
      }],
    };
    const detail = render(createElement(LegacyPersonProfile, { profile }));
    assert.equal(detail.split(expected).length - 1, 5, 'All totals and item amounts use the expected currency text');
    const listing = render(createElement(LegacyDirectory, { data: { capturedAt: '2026-11-07T00:00:00.000Z', profiles: [profile] } }));
    assert.equal(listing.split(expected).length - 1, 3, 'Directory totals use the same currency text');
  }
});

test('legacy source links preserve single references and keep unsafe references as text', () => {
  const profile: LegacyProfile = {
    id: 'source-fixture', slug: 'source-fixture', name: 'Source fixture', position: null, agency: null,
    status: null, term_start: null, term_end: null,
    saln_records: [{ year: 2025, total_assets: 123.45, total_liabilities: 0, net_worth: 123.45,
      date_filed: null, status: null, source_url: null, source_description: 'Original source description', assets: [], liabilities: [],
    }],
  };
  for (const [reference, clickable] of [
    ['https://example.org/source.pdf', true],
    ['http://example.org/source.pdf', true],
    ['/saln/source.pdf', true],
    ['https://example.org/source?url=https://example.org/report', true],
    ['https://example.org/source#https://example.org/report', true],
    ['https://archive.example/web/https://example.org/report', true],
    ['https://archive.example/view;source=https://records.example/statement.pdf', true],
    ['/view;source=https://records.example/statement.pdf', true],
    ['https://records.example/replay/target=https://archive.example/filing', true],
    ['/replay/target=https://archive.example/filing', true],
    ['/proxy/url=https://source.example/statement.pdf', true],
    ['https://records.example/glossary/protocol-https://', true],
    ['https://records.example/search?q=protocol https://', true],
    ['/glossary/protocol https://', true],
    ['/glossary/protocol https:///example', true],
    ['/glossary/protocolhttps:////example/file', true],
    ['https://records.example/glossary/protocol-https:///example', true],
    ['https://archive.example/replay/%28 https://records.example/file.pdf%29', true],
    ['/replay/%28 https://records.example/file.pdf%29', true],
    ['https://archive.example/search?q=%22 https://records.example/filing%22&format=pdf', true],
    ['https://records.example/search?q=protocol https://news.example:invalid', true],
    ['/replay/target%3Dhttps://news.example/report', true],
    ['https://records.example/replay/target%3dhttps://news.example/report', true],
    ['https://archive.example/view;source=(https://records.example/statement.pdf);format=pdf', true],
    ['/view;source=(https://records.example/statement.pdf);format=pdf', true],
    ['/view;source=%28https://records.example/statement.pdf%29;format=pdf', true],
    ['https://archive.example/redirect:https://source.example/file.pdf', true],
    ['/redirect:https://source.example/file.pdf', true],
    ['/redirect%3Ahttps://source.example/file.pdf', true],
    ['/proxy/%20https://source.example/file.pdf', true],
    ['https://archive.example/view;source=%22https://records.example/filing%22;format=pdf', true],
    ['/view;source=%7b%22url%22:%22https://records.example/filing%22%7d', true],
    ['https://archive.example/filing\u00a0', true],
    ['/filing\u00a0', true],
    // Preserve nested path values across RFC 3986 reserved syntax, raw or encoded.
    ...Array.from(":/?#[]@!$&'()*+,;=").flatMap(character => [
      [`https://archive.example/value${character}https://source.example/file.pdf`, true] as const,
      [`https://archive.example/value%${character.charCodeAt(0).toString(16)}https://source.example/file.pdf`, true] as const,
    ]),
    ['/source?url=https://example.org/report', true],
    ['javascript:alert(1)', false],
    ['javascript:https://example.org/report', false],
    ['data:text/html,unsafe', false],
    ['//example.org/source.pdf', false],
    ['https://user:password@example.org/source.pdf', false],
    ['https://example.org/\\source.pdf', false],
    ['https://example.org/\nsource.pdf', false],
    ['not a URL', false],
  ] as const) {
    profile.saln_records[0].source_url = reference;
    const before = structuredClone(profile);
    const html = renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile })));
    const entry = html.match(/<section\b[^>]*id="legacy-entry-1"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    assert.ok(entry);
    const hrefs = [...entry.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map(match => match[1]);
    const expectedHref = reference.replaceAll('&', '&amp;').replaceAll("'", '&#x27;');
    assert.deepEqual(hrefs, clickable ? [expectedHref] : [], reference);
    assert.ok(html.includes(clickable ? '>View source</a>' : '<p>Source reference</p>'), reference);
    assert.ok(html.includes('Original source description'));
    assert.deepEqual(profile, before, 'Source link presentation must not change the Legacy Record');

  }
});

test('explicit source lists keep complete destinations and preserve the original record', () => {
  const urls = [
    'https://one.example:8443',
    'https://archive.example/view;source=(https://bad.example:invalidhttps://records.example/file.pdf)',
    'https://archive.example/search?json=%09%22 https://inner.example/file%22&format=pdf',
    'https://[2001:db8::1]/last',
    'https://archive.example/filing\u00a0',
    'https://archive.example/path@value?next=https://@nested.example/path',
    '/encoded%C2%85value',
    'https://archive.example/filing/\ud83d\ude00',
  ];
  const profile: LegacyProfile = {
    id: 'source-list', slug: 'source-list', name: 'Source list', position: null, agency: null,
    status: null, term_start: null, term_end: null,
    saln_records: [{ year: 2025, total_assets: 1, total_liabilities: 0, net_worth: 1,
      date_filed: null, status: null, source_url: 'https://original.example/joined', source_description: 'Original description', assets: [], liabilities: [],
      sourceLinks: { urls, issue: 123, reviewedBy: 'Synthetic transcription reviewer', reviewedAt: '2026-12-09' },
    }],
  };
  const before = structuredClone(profile);
  const html = renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile })));
  const entry = html.match(/<section\b[^>]*id="legacy-entry-1"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? '';
  const hrefs = [...entry.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map(match => match[1].replaceAll('&amp;', '&').replaceAll('&#x27;', "'"));
  assert.deepEqual(hrefs, [...urls, 'https://github.com/JHNLWHD/saln-tracker-ph/issues/123']);
  assert.ok(entry.includes('Original tracker data'));
  assert.ok(entry.includes('Source links corrected'));
  assert.ok(entry.includes('https://original.example/joined'));
  assert.ok(entry.includes('Original description'));
  assert.deepEqual(profile, before);
  for (const damaged of [null, { ...profile.saln_records[0].sourceLinks!, urls: ['javascript:alert(1)'] }, { ...profile.saln_records[0].sourceLinks!, reviewedAt: '2026-02-30' }]) {
    const candidate = structuredClone(profile);
    candidate.saln_records[0].sourceLinks = damaged;
    const rendered = renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile: candidate })));
    const damagedEntry = rendered.match(/<section\b[^>]*id="legacy-entry-1"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? '';
    assert.ok(!damagedEntry.includes('<a'));
    assert.ok(damagedEntry.includes('https://original.example/joined'));
  }
});
