import { routeArgs } from './route-args';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { LegacyDirectory, LegacyPersonProfile } from '../app/components/LegacyRecords';
import { filterLegacyProfiles } from '../app/archive/legacy-directory';
import { officialPortraits } from '../app/design/official-portraits';
import { connectArchive } from '../app/db/client.server';
import { migrateArchive } from '../scripts/migrate';
import { legacyCopySchema } from '../scripts/legacy-copy';
import { typedFirestoreValue } from '../scripts/legacy-capture';
import { closeArchive } from '../app/archive/archive.server';
import { exportPublicSnapshot } from '../app/archive/snapshot.server';
import { applyReviewedManifest } from '../app/db/manifests.server';
import type { LegacyProfile } from '../app/db/legacy.server';
import baseline from './fixtures/legacy-public-2026-10-18.json';

test('joined source URLs render generically while nested URLs and the original record remain intact', () => {
  const urls = [
    'https://legacy.senate.gov.ph/2019%20SALN%20table%20summary%20Senate%20website.pdf',
    'https://www.abs-cbn.com/news/nation/2025/10/29/all-24-senators-of-20th-congress-release-salns-1343',
  ];
  const profile: LegacyProfile = structuredClone(baseline.profiles[0]);
  profile.id = profile.slug = 'another-person'; profile.name = 'Another Person';
  profile.saln_records = [{ ...profile.saln_records[0], year: 1900, source_url: urls.join(''), source_description: 'Original description' }];
  const render = () => renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile })));
  const entry = () => render().match(/<section\b[^>]*id="legacy-entry-1"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? '';
  const cases = [
    { reference: urls.join(''), expected: urls },
    { reference: 'https://files.example/report.pdfhttp://news.example/article', expected: ['https://files.example/report.pdf', 'http://news.example/article'] },
    { reference: 'https://one.example/ahttps://two.example/bhttp://three.example/c', expected: ['https://one.example/a', 'https://two.example/b', 'http://three.example/c'] },
    { reference: 'https://one.example/ahttps://one.example/a', expected: ['https://one.example/a', 'https://one.example/a'] },
    { reference: 'HTTPS://ONE.EXAMPLE/report.pdf https://two.example/b', expected: ['HTTPS://ONE.EXAMPLE/report.pdf', 'https://two.example/b'] },
    { reference: 'https://one.example/a\nhttps://two.example/b', expected: ['https://one.example/a', 'https://two.example/b'] },
    { reference: 'https://archive.example/?q=https://news.example/report', expected: ['https://archive.example/?q=https://news.example/report'] },
    { reference: 'https://archive.example/#https://news.example/report', expected: ['https://archive.example/#https://news.example/report'] },
    { reference: 'https://archive.example/replay/target=https://news.example/report', expected: ['https://archive.example/replay/target=https://news.example/report'] },
    { reference: 'https://archive.example/proxy/https://news.example/report', expected: ['https://archive.example/proxy/https://news.example/report'] },
    { reference: 'https://archive.example/glossary/protocol https://', expected: ['https://archive.example/glossary/protocol https://'] },
    { reference: '/saln/original.pdf', expected: ['/saln/original.pdf'] },
  ];
  for (const { reference, expected } of cases) {
    profile.saln_records[0].source_url = reference;
    const before = structuredClone(profile), html = entry();
    assert.deepEqual([...html.matchAll(/href="([^"]+)"[^>]*>(View source[^<]*)<\/a>/g)].map(row => [row[1], row[2]]), expected.map((href, index) => [href, expected.length === 1 ? 'View source' : `View source ${index + 1}`]), reference);
    assert.equal((html.match(/<a [^>]*target="_blank" rel="noopener noreferrer"[^>]*>View source/g) ?? []).length, expected.length, 'Every source link opens in a new tab');
    assert.ok(html.includes(reference));
    assert.ok(html.includes('Original description'));
    assert.deepEqual(profile, before);
  }
});

test('headings show the reporting date when it is not the December 31 year-end or a year has two entries; otherwise they stay plain', () => {
  const profile: LegacyProfile = structuredClone(baseline.profiles[0]);
  const base = profile.saln_records[0];
  const entry = (year: number, source_description: string | null) => ({ ...base, year, source_description });
  const headings = (records: ReturnType<typeof entry>[]) => [...renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile: { ...profile, saln_records: records } }))).matchAll(/<h2 id="legacy-year-\d+">([^<]*)<\/h2>/g)].map(row => row[1]);
  assert.deepEqual(headings([entry(2019, 'Senator, as of June 30, 2019. Mixed reporting dates.'), entry(2019, 'Senate 2019 summary')]), ['2019 SALN entry · as of June 30, 2019', '2019 SALN entry']);
  assert.deepEqual(headings([entry(2019, 'Senator, as of June 30, 2019.')]), ['2019 SALN entry · as of June 30, 2019']);
  assert.deepEqual(headings([entry(2019, 'Senator, as of December 31, 2019, row 12.'), entry(2019, 'as of June 30, 2019')]), ['2019 SALN entry · as of December 31, 2019', '2019 SALN entry · as of June 30, 2019']);
  assert.deepEqual(headings([entry(2019, 'as of December 31, 2019'), entry(2020, 'as of December 31, 2020'), entry(2021, null)]), ['2021 SALN entry', '2020 SALN entry', '2019 SALN entry']);
});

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
    const loaded = await (await home(routeArgs({ request: new Request('http://localhost/'), params: {}, context: {} }, '/'))).data.records;
    assert.deepEqual(loaded.legacy?.profiles.map(row => [row.id, row.slug]), [['neighbor', 'neighbor-slug'], ['collision-neighbor', 'fallback-0'], ['shared-one', 'shared-slug'], ['shared-two', 'shared-slug'], ['fallback-0', 'fallback-0'], ['fallback-1', 'fallback-1'], ['fallback-2', 'fallback-2']]);
    for (const { id } of documents) {
      const { data: result } = await person(routeArgs({ request: new Request(`http://localhost/official/${id}`), params: { slug: id }, context: {} }, '/official/:slug'));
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

test('default profiles are served from the legacy capture without reading reviewed tables', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'saln-legacy-only-'));
  const url = `file:${join(directory, 'archive.db')}`, { client } = connectArchive({ url });
  const previous = { ARCHIVE_ADAPTER: process.env.ARCHIVE_ADAPTER, TURSO_DATABASE_URL: process.env.TURSO_DATABASE_URL, TURSO_AUTH_TOKEN: process.env.TURSO_AUTH_TOKEN };
  const documents = [{ id: 'only-legacy', path: 'officials/only-legacy', data: typedFirestoreValue({ name: 'Only Legacy', slug: 'only-slug', saln_records: [] }) }];
  try {
    // No migrations: the reviewed tables do not exist, so any reviewed read would throw.
    await client.executeMultiple(legacyCopySchema.join(';'));
    await client.execute({ sql: 'INSERT INTO legacy_firestore_captures VALUES (?, ?, ?, ?, ?, ?, ?)', args: ['a'.repeat(64), 'saln-tracker-ph', 'public_reader', '2026-10-18T00:00:00.000Z', documents.length, '{}', JSON.stringify(documents)] });
    Object.assign(process.env, { ARCHIVE_ADAPTER: 'turso', TURSO_DATABASE_URL: url }); delete process.env.TURSO_AUTH_TOKEN;
    const { loader: person } = await import('../app/routes/official.$slug');
    const args = (slug: string, query = '') => routeArgs({ request: new Request(`http://localhost/official/${slug}${query}`), params: { slug }, context: {} }, '/official/:slug');
    const response = await person(args('only-legacy'));
    assert.equal(response.data.legacy?.id, 'only-legacy');
    const { headers } = await import('../app/routes/official.$slug');
    const policy = headers({ loaderHeaders: new Headers(response.init?.headers), errorHeaders: undefined });
    assert.equal(policy['Cache-Control'], 'private, max-age=300');
    await assert.rejects(person(args('only-slug', '?from=bookmark')), error => error instanceof Response && error.status === 301 && error.headers.get('Location') === '/official/only-legacy?from=bookmark');
  } finally {
    await closeArchive(); client.close();
    for (const [key, value] of Object.entries(previous)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
    await rm(directory, { recursive: true, force: true });
  }
});

test('failed profile prefetches must not be stored, even when an exception has no response headers', async () => {
  const { headers } = await import('../app/routes/official.$slug');
  for (const errorHeaders of [new Response('Not Found', { status: 404 }).headers, undefined]) {
    const result = headers({ loaderHeaders: new Headers(), errorHeaders });
    assert.equal(new Headers(result).get('Cache-Control'), 'no-store');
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
    const loaded = await (await home(routeArgs({ request: new Request('http://localhost/'), params: {}, context: {} }, '/'))).data.records;
    assert.deepEqual(loaded.legacy?.profiles.map(row => [row.id, row.slug]), [['healthy', 'healthy'], ['numeric-slug', 'numeric-slug'], ['boolean-slug', 'boolean-slug'], ['opaque-slug', 'opaque-slug']]);
    for (const id of ['healthy', 'numeric-slug', 'boolean-slug', 'opaque-slug']) {
      const { data: result } = await person(routeArgs({ request: new Request(`http://localhost/official/${id}`), params: { slug: id }, context: {} }, '/official/:slug'));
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
  const render = (profiles: LegacyProfile[]) => renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyDirectory, { data: { ...data, profiles } })));
  const html = render(data.profiles);
  assert.deepEqual([...html.matchAll(/<article[^>]*aria-label="([^"]+)"/g)].map(match => match[1]), ['Z president', 'A vice president', 'B senator', 'Z senator', 'Y chairperson', 'Z chairperson', 'A commissioner', 'Z commissioner', 'B commissioner', 'A former president', 'Another profile']);
  const directoryStart = html.indexOf('<section class="directory-panel"');
  assert.ok(directoryStart > 0);
  const lead = html.slice(0, directoryStart);
  assert.match(lead, /class="official-featured[ "]/);
  assert.match(lead, /<article(?=[^>]*aria-label="Z president")(?=[^>]*class="[^"]*official-card-president[ "])[^>]*>/);
  assert.match(lead, /<article(?=[^>]*aria-label="A vice president")(?=[^>]*class="[^"]*official-card-vice-president[ "])[^>]*>/);
  assert.deepEqual([...lead.matchAll(/<h2\b[^>]*><a[^>]*>([^<]+)<\/a><\/h2>/g)].map(match => match[1]), ['Z president', 'A vice president']);
  assert.doesNotMatch(html.slice(directoryStart), /<article[^>]*aria-label="(?:Z president|A vice president)"/);
  for (const heading of ['Current officials', 'Former officials', 'Executive Branch', 'Legislative Branch', 'Constitutional Commissions', 'Agency not recorded']) assert.ok(html.includes(heading), heading);
  const singleExecutive = render(data.profiles.filter(person => person.id !== 'vp'));
  assert.doesNotMatch(singleExecutive, /official-featured|official-card-president/);
  assert.match(singleExecutive, /<article[^>]*aria-label="Z president"/);
  const duplicateExecutive = render([...data.profiles, profile('duplicate-president', 'Another president', 'President', 'EXECUTIVE')]);
  assert.doesNotMatch(duplicateExecutive, /official-featured/);
  assert.deepEqual(data, before, 'Display grouping must not change the preserved source data');
});

test('directory cards show local portraits and profiles credit their sources', async () => {
  const profile: LegacyProfile = baseline.profiles.find(person => person.id === 'alan-peter-cayetano')!;
  const render = (content: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, content));
  const directory = render(createElement(LegacyDirectory, { data: { ...baseline, profiles: [profile] } }));
  assert.match(directory, /class="official-grid[ "]/);
  assert.match(directory, /<article[^>]*aria-label="Alan Peter Cayetano"[^>]*>[\s\S]*?<img[^>]*src="\/officials\/alan-peter-cayetano\.webp" alt=""[^>]*>[\s\S]*?<h4>[^<]*<a[^>]*>Alan Peter Cayetano<\/a>/);

  const page = render(createElement(LegacyPersonProfile, { profile }));
  assert.match(page, /alt="Portrait of Alan Peter Cayetano"/);
  assert.match(page, /<figcaption><a href="https:\/\/commons\.wikimedia\.org\/[^"]+">Photo<\/a> by Senate of the Philippines/);

  const noPortrait = render(createElement(LegacyPersonProfile, { profile: { ...profile, id: 'without-local-portrait' } }));
  assert.doesNotMatch(noPortrait, /<img|<figcaption/);

  const assets = new Set(Object.values(officialPortraits).flatMap(portrait => portrait ? [portrait.src] : []));
  await Promise.all([...assets].map(src => access(new URL(`../public${src}`, import.meta.url))));
});

test('Grace Poe shows her portrait and, once recorded as a former senator, groups and filters as a former official', async () => {
  const entry = { year: 2015, total_assets: 125658991.97, total_liabilities: 36540231.95, net_worth: 89118760.02, date_filed: null, status: 'submitted', source_url: 'https://pcij.org/2016/05/04/poes-2015-saln-p89-m-net-worthbrp125-m-assets-p36-m-liabilities/', source_description: 'Senator · Original PCIJ article', assets: [], liabilities: [] };
  const poe = (recorded: Partial<LegacyProfile>): LegacyProfile => ({ id: 'grace-poe', slug: 'grace-poe', name: 'Grace Poe', position: 'Senator', agency: 'LEGISLATIVE', status: null, term_start: null, term_end: null, saln_records: [entry], ...recorded });
  const former = poe({ position: 'Former Senator', status: 'inactive', term_start: '2013-06-30', term_end: '2025-06-30' });
  const sitting = baseline.profiles.find(person => person.id === 'alan-peter-cayetano')!;
  const render = (content: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, content));
  const section = (html: string, title: string) => html.match(new RegExp(`<section[^>]*aria-label="${title}"[^>]*>[\\s\\S]*?(?=<section[^>]*aria-label="|$)`))?.[0] ?? '';
  const names = (html: string) => [...html.matchAll(/<article[^>]*aria-label="([^"]+)"/g)].map(match => match[1]);

  // Stored like the hosted capture: only a typed public profile, read back through the application.
  const directory = await mkdtemp(join(tmpdir(), 'saln-legacy-poe-'));
  const url = `file:${join(directory, 'archive.db')}`, { client } = connectArchive({ url });
  const previous = { ARCHIVE_ADAPTER: process.env.ARCHIVE_ADAPTER, TURSO_DATABASE_URL: process.env.TURSO_DATABASE_URL, TURSO_AUTH_TOKEN: process.env.TURSO_AUTH_TOKEN };
  try {
    await client.executeMultiple(legacyCopySchema.join(';'));
    const documents = [former, sitting].map(({ id, ...fields }) => ({ id, path: `officials/${id}`, data: typedFirestoreValue(fields) }));
    await client.execute({ sql: 'INSERT INTO legacy_firestore_captures VALUES (?, ?, ?, ?, ?, ?, ?)', args: ['b'.repeat(64), 'saln-tracker-ph', 'public_reader', '2026-12-15T00:00:01.000Z', documents.length, '{}', JSON.stringify(documents)] });
    Object.assign(process.env, { ARCHIVE_ADAPTER: 'turso', TURSO_DATABASE_URL: url }); delete process.env.TURSO_AUTH_TOKEN;
    const { readLegacyRecords } = await import('../app/db/legacy.server');
    const stored = (await readLegacyRecords())!.profiles.find(person => person.id === 'grace-poe')!;
    assert.deepEqual(stored, former, 'The stored record is read back exactly');
  } finally {
    client.close();
    for (const [key, value] of Object.entries(previous)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
    await rm(directory, { recursive: true, force: true });
  }

  const data = { capturedAt: '2026-12-15T00:00:01.000Z', profiles: [former, sitting] };
  const html = render(createElement(LegacyDirectory, { data }));
  assert.deepEqual(names(section(html, 'Former officials')), ['Grace Poe']);
  assert.deepEqual(names(section(html, 'Current officials')), ['Alan Peter Cayetano']);
  assert.doesNotMatch(html, /Status not recorded/);
  assert.match(html, /<article[^>]*aria-label="Grace Poe"[^>]*>[\s\S]*?<img[^>]*src="\/officials\/grace-poe\.webp"/);
  assert.deepEqual(filterLegacyProfiles(data.profiles, { q: '', branch: '', status: 'inactive', year: '' }).map(person => person.id), ['grace-poe']);
  assert.deepEqual(filterLegacyProfiles(data.profiles, { q: '', branch: '', status: 'active', year: '' }).map(person => person.id), ['alan-peter-cayetano']);

  const page = render(createElement(LegacyPersonProfile, { profile: former }));
  assert.match(page, /Former Senator/);
  assert.match(page, /alt="Portrait of Grace Poe"/);
  assert.match(page, /<figcaption><a href="https:\/\/commons\.wikimedia\.org\/wiki\/File:Senator_Grace_Poe[^"]+">Photo<\/a> by Commission on Appointments of the Philippines/);
  for (const value of ['inactive', '2013-06-30', '2025-06-30', '89,118,760.02']) assert.ok(page.includes(value), value);

  // Missing stays missing: the portrait does not invent a status.
  const unrecorded = render(createElement(LegacyDirectory, { data: { ...data, profiles: [poe({})] } }));
  assert.deepEqual(names(section(unrecorded, 'Status not recorded')), ['Grace Poe']);
  assert.match(render(createElement(LegacyPersonProfile, { profile: poe({}) })), /alt="Portrait of Grace Poe"/);
});

test('the 11 newest profiles show their exact-ID portraits with credits, and any other ID keeps its initials', async () => {
  const names = {
    'bong-revilla-jr': 'Bong Revilla Jr.', 'cynthia-villar': 'Cynthia Villar', 'francis-tolentino': 'Francis Tolentino', 'franklin-drilon': 'Franklin Drilon',
    'gregorio-honasan': 'Gregorio Honasan II', 'koko-pimentel': 'Koko Pimentel', 'manny-pacquiao': 'Manny Pacquiao', 'nancy-binay': 'Nancy Binay',
    'ralph-recto': 'Ralph Recto', 'richard-gordon': 'Richard Gordon', 'sonny-angara': 'Sonny Angara',
  };
  const profile = (id: string, name: string): LegacyProfile => ({ id, slug: id, name, position: 'Former Senator', agency: 'LEGISLATIVE', status: 'inactive', term_start: null, term_end: null, saln_records: [] });
  const render = (content: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, content));
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const card = (html: string, name: string) => html.match(new RegExp(`<article[^>]*aria-label="${escape(name)}"[^>]*>[\\s\\S]*?</article>`))?.[0] ?? '';

  const entries = Object.entries(names);
  const directory = render(createElement(LegacyDirectory, { data: { capturedAt: '2026-12-15T00:00:04.000Z', profiles: entries.map(([id, name]) => profile(id, name)) } }));
  for (const [id, name] of entries) {
    const portrait = officialPortraits[id];
    assert.ok(portrait, `${id} has a portrait`);
    assert.equal(portrait.src, `/officials/${id}.webp`);
    assert.match(portrait.sourceUrl, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:[^\s]+$/);
    assert.ok(portrait.author && portrait.license && portrait.licenseUrl, `${id} credits its author and licence`);
    assert.match(card(directory, name), /<img[^>]*src="[^"]+" alt=""[^>]*>/);
    assert.ok(card(directory, name).includes(`src="${portrait.src}"`), `${id} card uses its own portrait`);

    const page = render(createElement(LegacyPersonProfile, { profile: profile(id, name) }));
    assert.match(page, new RegExp(`alt="Portrait of ${escape(name)}"`));
    assert.match(page, new RegExp(`<figcaption><a href="${escape(portrait.sourceUrl)}">Photo</a> by ${escape(portrait.author)} · <a href="${escape(portrait.licenseUrl)}">${escape(portrait.license)}</a>`));

    // Every portrait is a real file in the same 350x461 WebP shape.
    const bytes = await readFile(new URL(`../public${portrait.src}`, import.meta.url));
    assert.equal(bytes.toString('ascii', 0, 4) + bytes.toString('ascii', 8, 12), 'RIFFWEBP', id);
    assert.deepEqual([bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff], [350, 461], `${id} dimensions`);
  }
  assert.equal(new Set(entries.map(([id]) => officialPortraits[id]!.sourceUrl)).size, entries.length, 'No two profiles share a photo');
  // The first Gordon photo was the other man in a two-person filing photo (Alunan, on the right); his caption names Gordon on the left only.
  assert.doesNotMatch(officialPortraits['richard-gordon']!.sourceUrl, /Alunan/);

  // Only the exact ID matches: near misses and inherited property names keep the initials fallback.
  for (const [id, name, initials] of [['bong-revilla', 'Bong Revilla Jr.', 'BR'], ['gregorio-honasan-ii', 'Gregorio Honasan II', 'GH'], ['sonny-angara-2', 'Sonny Angara', 'SA'], ['constructor', 'Constructor Person', 'CP']]) {
    assert.equal(Object.hasOwn(officialPortraits, id), false, id);
    const missing = render(createElement(LegacyDirectory, { data: { capturedAt: '2026-12-15T00:00:04.000Z', profiles: [profile(id, name)] } }));
    assert.doesNotMatch(card(missing, name), /<img/);
    assert.match(card(missing, name), new RegExp(`<span class="official-portrait" aria-hidden="true">${initials}</span>`));
    assert.doesNotMatch(render(createElement(LegacyPersonProfile, { profile: profile(id, name) })), /<img|<figcaption/);
  }
});

test('legacy profile timeline keeps same-year entries distinct and previews archive PDFs only', () => {
  const { saln_records: [sample], ...person } = baseline.profiles[0];
  const profile: LegacyProfile = { ...person, saln_records: [
    { ...sample, year: 2023, source_url: 'https://saln.bettergov.ph.example/saln/report.pdf' },
    { ...sample, year: 2024, source_url: 'https://saln.bettergov.ph/saln/aimee-ferolino/2024-aimee-ampoloquio.pdf' },
    { ...sample, year: 2024, source_url: '/saln/aimee-ferolino/2023-aimee-ampoloquio.pdf' },
  ] };
  const html = renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile })));
  const timeline = html.match(/<nav\b[^>]*aria-label="Reporting timeline"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(timeline);
  assert.deepEqual([...timeline.matchAll(/href="(#[^"]+)"[^>]*><span>(\d+)<\/span>/g)].map(([, href, year]) => [href, year]), [
    ['#legacy-entry-2', '2024'], ['#legacy-entry-1', '2023'],
  ]);
  assert.match(timeline, /2 entries/);
  const filings = [...html.matchAll(/<section\b[^>]*id="(legacy-entry-\d+)"[^>]*>([\s\S]*?)<\/section>/g)];
  assert.deepEqual(filings.map(([, id]) => id), ['legacy-entry-2', 'legacy-entry-3', 'legacy-entry-1']);
  for (const [, , filing] of filings.slice(0, 2)) assert.match(filing, /aria-expanded="false"[^>]*>Preview PDF<\/button>/);
  assert.doesNotMatch(filings[2][2], /Preview PDF/);
  assert.match(filings[2][2], /href="https:\/\/saln\.bettergov\.ph\.example\/saln\/report\.pdf"/);
});

test('Home combines URL-backed filters and displays the selected reporting year', async () => {
  const prior = { ARCHIVE_ENVIRONMENT: process.env.ARCHIVE_ENVIRONMENT, ARCHIVE_ADAPTER: process.env.ARCHIVE_ADAPTER };
  Object.assign(process.env, { ARCHIVE_ENVIRONMENT: 'preview', ARCHIVE_ADAPTER: 'local' });
  try {
    const { loader: home } = await import('../app/routes/home');
    const load = (search: string) => home(routeArgs({ request: new Request(`http://localhost/${search}`), params: {}, context: {} }, '/'));
    const search = '?q=president&branch=EXECUTIVE&status=active&year=2022';
    const { data: result } = await load(search);
    const { legacy, options } = await result.records;
    assert.ok(legacy);
    assert.deepEqual(legacy.profiles.map(profile => profile.id), ['ferdinand-bongbong-romualdez-marcos-jr', 'sara-zimmerman-duterte']);
    for (const profile of legacy.profiles) assert.deepEqual(profile, baseline.profiles.find(row => row.id === profile.id));

    const html = renderToStaticMarkup(createElement(StaticRouter, { location: `/${search}` }, createElement(LegacyDirectory, { data: legacy, filters: result.filters, options })));
    for (const [field, value] of Object.entries({ branch: 'EXECUTIVE', status: 'active', year: '2022' })) {
      const select = html.match(new RegExp(`<select\\b[^>]*name="${field}"[^>]*>([\\s\\S]*?)</select>`))?.[1];
      assert.ok(select, field);
      assert.match(select, new RegExp(`<option(?=[^>]*value="${value}")(?=[^>]*selected="")[^>]*>`), field);
    }
    assert.match(html, /<option[^>]*value="CONSTITUTIONAL_COMMISSION"/, 'A filtered view keeps options from the full archive');
    assert.match(html, /role="status"[^>]*>2 profiles · 2 SALN entries/);
    assert.doesNotMatch(html, /class="official-featured[ "]/);
    const toolbarStart = html.indexOf('<div class="directory-toolbar"');
    assert.ok(toolbarStart > 0);
    assert.doesNotMatch(html.slice(0, toolbarStart), /<article\b/);
    const results = html.slice(toolbarStart);
    assert.equal((results.match(/<article\b/g) ?? []).length, 2);
    const profileLinks = [...results.matchAll(/<h4\b[^>]*><a\b[^>]*href="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(profileLinks, legacy.profiles.map(profile => `/official/${encodeURIComponent(profile.id)}`));
    assert.match(html, /₱960,700,422\.23/);
    assert.match(html, /₱71,658,841\.00/);
    assert.doesNotMatch(html, /₱1,375,378,062\.74/, 'A selected year shows its reported amount');
    const noMatches = await (await load('?branch=LEGISLATIVE&status=inactive&year=2022')).data.records;
    assert.deepEqual(noMatches.legacy?.profiles, []);
    for (const invalid of ['?branch=EXECUTIVE&branch=LEGISLATIVE', '?status=active&status=inactive', '?year=0000']) {
      await assert.rejects(load(invalid), error => error instanceof Response && error.status === 400, invalid);
    }
  } finally {
    for (const [key, value] of Object.entries(prior)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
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
      legacyPeople: [{ person: { id: 'person-canonical', slug: 'canonical-person', canonicalName: 'Canonical Test Name', nameVariants: [] }, identifiers: [], slugs: ['legacy-person', 'short-slug', 'former-identifier'], sourceUrl: 'https://example.org/legacy-person' }], matches: [], documents: [],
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
    const homeData = await (await home(args('/'))).data.records;
    const legacy = homeData.legacy;
    assert.ok(legacy, 'Home must expose the migrated data instead of only the reviewed subset');
    assert.equal(legacy.profiles.length, 4);
    assert.deepEqual(legacy.profiles.slice(1).map(row => row.saln_records.length), [0, 0, 0]);
    assert.equal(legacy.profiles[0].saln_records.length, 2, 'Same-year entries must remain distinct');
    assert.equal(legacy.profiles[0].name, 'Legacy Person', 'Only the latest capture is displayed');
    assert.deepEqual(legacy.profiles[0].saln_records.map(row => row.net_worth), [1375378062.74, 987.65]);
    assert.ok(!JSON.stringify(homeData).includes('must-not-publish'));
    const listing = await (await home(args('/?q=Commissioner'))).data.records;
    assert.equal(listing.legacy?.profiles.length, 1);
    assert.equal((await (await home(args('/?q=absent'))).data.records).legacy?.profiles.length, 0);
    for (const [path, target] of [['/people', '/'], ['/people?q=Commissioner', '/?q=Commissioner'], ['/people?q=Legacy+Person', '/?q=Legacy+Person']]) await assert.rejects(people(args(path)), error => error instanceof Response && error.status === 301 && error.headers.get('Location') === target);
    assert.equal((await (await people(args('/people?view=reviewed'))).data.directory).total, 0);
    const { data: reviewedPeriod } = await people(args('/people?year=2024'));
    assert.equal(reviewedPeriod.filters.year, '2024', 'Existing period-filtered directory URLs continue to use the Reviewed Archive');
    assert.equal((await reviewedPeriod.directory).total, 0);
    for (const path of ['/people?q=a&q=b', '/people?amount=1', '/people?view=unknown']) await assert.rejects(people(args(path)), error => error instanceof Response && error.status === 400);
    for (const path of ['/?q=a&q=b', '/?q=' + 'a'.repeat(129), '/?view=unknown', '/?view=reviewed&view=reviewed']) await assert.rejects(home(args(path)), error => error instanceof Response && error.status === 400);
    await assert.rejects(home(args('/?q=Legacy&view=reviewed')), error => error instanceof Response && error.status === 302 && error.headers.get('Location') === '/people?q=Legacy&view=reviewed');
    const { data: detail } = await person({ ...args('/official/legacy-person'), params: { slug: 'legacy-person' } });
    assert.deepEqual(detail.legacy?.saln_records, legacy.profiles[0].saln_records);
    assert.ok(detail.legacy);
    const location = { pathname: '/official/legacy-person', search: '?q=private&utm_source=private', hash: '', key: 'test', state: null };
    const metadata = profileMeta({ data: detail, location });
    assert.ok(metadata.some(tag => 'property' in tag && tag.property === 'og:url' && tag.content === 'https://saln.bettergov.ph/official/legacy-person'));
    assert.ok(metadata.some(tag => 'property' in tag && tag.property === 'og:title' && tag.content === 'Legacy Person | SALN Tracker PH'));
    assert.doesNotMatch(JSON.stringify(metadata), /private|must-not-publish/);
    assert.ok(metadata.some(tag => 'content' in tag && tag.content?.includes('SALN entries')));
    assert.ok(!metadata.some(tag => 'content' in tag && /Archive|Source Documents|Original tracker data/.test(tag.content ?? '')));
    await assert.rejects(person({ ...args('/official/short-slug?source=legacy'), params: { slug: 'short-slug' } }), error => error instanceof Response && error.status === 301 && error.headers.get('Location') === '/official/legacy-person?source=legacy');
    await assert.rejects(person({ ...args('/official/former-identifier'), params: { slug: 'former-identifier' } }), error => error instanceof Response && error.status === 301 && error.headers.get('Location') === '/official/legacy-person', 'A former identifier known only to the reviewed Person must reach its Legacy Record');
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
      const { data: detail } = await person({ ...args(`/official/${id}`), params: { slug: id } });
      assert.ok(detail.legacy);
      assert.equal(detail.legacy.id, id);
      assert.deepEqual(detail.legacy.saln_records, []);
    }
    assert.match(listingHtml, /<form[^>]*action="\/"/);
    const searchHtml = render(createElement(LegacyDirectory, { data: listing.legacy!, query: 'Commissioner' }));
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
    const { data: reviewed } = await person({ ...args('/official/canonical-person?view=reviewed'), params: { slug: 'canonical-person' } });
    assert.equal(reviewed.person?.person.eligibility, 'unverified');
    assert.deepEqual(reviewed.person?.financialSummaries, []);
    const scope = profileMeta({ data: reviewed, location: { ...location, pathname: '/official/canonical-person', search: '?view=reviewed&utm_source=private' } });
    assert.ok(scope.some(tag => 'property' in tag && tag.property === 'og:url' && tag.content === 'https://saln.bettergov.ph/official/canonical-person?view=reviewed'));
    assert.ok(scope.some(tag => 'property' in tag && tag.property === 'og:title' && tag.content === 'Canonical Test Name | SALN Tracker PH'));
    assert.doesNotMatch(JSON.stringify(scope), /net worth|supporting sources|private/);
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
