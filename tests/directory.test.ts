import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { directoryFilters, directoryHref } from '../app/archive/directory';
import { connectArchive } from '../app/db/client.server';
import { applyReviewedManifest } from '../app/db/manifests.server';
import { createDbArchive } from '../app/db/people.server';
import { migrateArchive } from '../scripts/migrate';

const filters = (query = '') => directoryFilters(new URLSearchParams(query));
test('URL filters reject unsupported fields, repeated values and bad periods; pagination preserves approved filters', () => {
  for (const query of ['amount=100', 'q=x&q=y', 'year=0000', 'page=-1', 'page=1.1', 'tenure=unknown', 'documents=claimed', `q=${'a'.repeat(129)}`]) assert.throws(() => filters(query));
  assert.equal(filters('year=1800').year, '1800');
  assert.equal(directoryHref(filters('q=Risa&documents=available'), 2), '/people?q=Risa&documents=available&page=2');
  assert.equal(directoryHref(filters(), 1, 'reviewed'), '/people?view=reviewed');
  assert.equal(directoryHref(filters('q=Risa'), 2, 'reviewed'), '/people?q=Risa&page=2&view=reviewed');
});

test('native directory searches only public identity/office fields and applies roster, correction and eligibility boundaries', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'saln-directory-')), { client, db } = connectArchive({ url: `file:${join(directory, 'archive.db')}` });
  const root = new URL('../data/reviewed/', import.meta.url);
  async function apply(path: string) { const input = JSON.parse(await readFile(new URL(path, root), 'utf8')); return applyReviewedManifest(db, input.kind ? input : { id: `person:${input.person.id}`, version: 1, kind: 'person', payload: input }); }
  try {
    await migrateArchive(db);
    for (const path of ['0001-ferdinand-marcos-jr.json', '0002-risa-hontiveros.json', '0003-legacy-identities.json', '0004-sara-duterte.json', '0005-executive-roster-2026-09-28.json']) await apply(path);
    for (const folder of ['senate-2022-cohort', 'stage-one-completion']) for (const path of (await readdir(new URL(`${folder}/`, root))).filter(path => path.endsWith('.json')).sort()) await apply(`${folder}/${path}`);
    const archive = createDbArchive(db), browse = (query = '') => archive.browsePeople(filters(query));
    assert.equal((await browse()).total, 27); assert.equal((await browse('tenure=current')).total, 27); assert.equal((await browse('tenure=former')).total, 0);
    assert.equal((await browse('q=Sherwin')).rows[0].slug, 'win-gatchalian'); assert.equal((await browse('q=Isabela')).rows[0].slug, 'faustino-bojie-dy-iii');
    assert.equal((await browse('q=Senator')).total, 24); assert.equal((await browse('office=office-senate-president-ph&tenure=current')).total, 1);
    assert.equal((await browse('jurisdiction=jurisdiction-isabela')).total, 1); assert.equal((await browse('jurisdiction=jurisdiction-ph')).total, 27);
    for (const q of ['%25', '_', '%27+OR+1%3D1--']) assert.equal((await browse(`q=${q}`)).total, 0);
    assert.equal((await browse('page=999')).page, 1); assert.equal((await browse('documents=available')).total, 0);
    const review = { reviewedAt: '2026-10-02', reviewedBy: 'private test reviewer' }, bytes = Buffer.from('%PDF-1.7\nSynthetic directory fixture\n%%EOF\n'), sha256 = createHash('sha256').update(bytes).digest('hex');
    await applyReviewedManifest(db, { id: 'synthetic-filing', version: 1, kind: 'filing', payload: { review, filing: { id: 'synthetic-filing', personId: 'person-risa-hontiveros', filerName: 'FAMILYNAME FIRST', reportingDate: { value: '2024', precision: 'year' }, executionDate: null, receiptDate: null, supersedesFilingId: null }, document: { id: 'synthetic-document', filingId: 'synthetic-filing', fileName: 'unindexed-document-label.pdf', mediaType: 'application/pdf', byteSize: bytes.byteLength, sha256, originalUrl: 'https://example.org/source', provenanceType: 'official_download', provenanceNote: 'unindexed-document-text', officialReleaseDate: null, acquisitionDate: { value: '2026-10-02', precision: 'day' }, archivePublicationDate: '2026-10-02T00:00:00.000Z', transcriptionLevel: 'document_only' } } }, { bytes, storage: { async get() { return bytes; }, async put() { return { created: true, storageKey: `documents/sha256/${sha256}` }; } } });
    await applyReviewedManifest(db, { id: 'synthetic-report', version: 1, kind: 'report', payload: { review, report: { id: 'synthetic-report', personId: 'person-risa-hontiveros', title: 'unindexed-article-prose', url: 'https://example.org/report', publisher: 'Test', publishedDate: null, note: '55555.00' } } });
    const source = { sourceDocumentId: 'synthetic-document', location: 'Printed total box' };
    await applyReviewedManifest(db, { id: 'synthetic-summary', version: 1, kind: 'summary', payload: { review, summary: { id: 'synthetic-summary', filingId: 'synthetic-filing', currency: 'PHP', totalAssets: '55555.00', totalLiabilities: '1000.00', declaredNetWorth: '54555.00', sources: { totalAssets: source, totalLiabilities: source, declaredNetWorth: source } } } });
    const financialRow = (await browse('q=Risa')).rows[0];
    assert.equal(financialRow.latestSummary?.declaredNetWorth, '54555.00');
    assert.deepEqual(financialRow.summaryReportingDate, { value: '2024', precision: 'year' });
    assert.equal((await browse()).rows[0].id, 'person-risa-hontiveros', 'Acquired copies appear before empty profiles, before pagination');
    await applyReviewedManifest(db, { id: 'synthetic-summary-correction', version: 1, kind: 'correction', payload: { review, target: { type: 'financial_summary', id: 'synthetic-summary' }, previousCorrectionId: null, reason: 'Synthetic reviewed transcription correction', changes: { declaredNetWorth: '54554.99' }, citations: [{ id: 'summary-proof', title: 'Printed total box', url: 'https://example.org/source', publisher: 'Test', type: 'official_record', supports: ['declaredNetWorth'], publishedDate: null }] } });
    assert.equal((await browse('q=Risa')).rows[0].latestSummary?.declaredNetWorth, '54554.99');
    assert.equal((await browse('q=FAMILYNAME')).total, 1); assert.equal((await browse('year=2024&documents=available')).total, 1);
    for (const q of ['unindexed-document-label', 'unindexed-document-text', 'unindexed-article-prose', '55555.00']) assert.equal((await browse(`q=${q}`)).total, 0);
    const correction = { id: 'correct-directory-name', version: 1, kind: 'correction', payload: { review, target: { type: 'person', id: 'person-risa-hontiveros' }, previousCorrectionId: null, reason: 'Synthetic approved identity correction', changes: { canonicalName: 'Reviewed Person Name', nameVariants: ['NewAliasUnique'] }, citations: [{ id: 'name-proof', title: 'Synthetic name evidence', url: 'https://example.org/name', publisher: 'Test', type: 'official_record', supports: ['canonicalName', 'nameVariants'], publishedDate: null }] } };
    await applyReviewedManifest(db, correction);
    assert.equal((await browse('q=NewAliasUnique')).rows[0].canonicalName, 'Reviewed Person Name'); assert.equal((await browse('q=Ana+Theresia')).total, 0);
    await applyReviewedManifest(db, { ...correction, id: 'unicode-directory-name', payload: { ...correction.payload, previousCorrectionId: correction.id, changes: { canonicalName: 'MUÑOZ', nameVariants: ['NewAliasUnique'] } } });
    for (const q of ['muñoz', 'MUN\u0303OZ']) {
      const query = new URLSearchParams({ q }).toString();
      assert.equal((await browse(query)).rows[0]?.canonicalName, 'MUÑOZ');
    }
    // Office and jurisdiction must hold on the same Tenure: Dy's Isabela Tenure is House Representative; Dy's Speaker Tenure is national.
    assert.equal((await browse('office=office-senator-ph&jurisdiction=jurisdiction-isabela')).total, 0);
    assert.equal((await browse('office=office-house-speaker-ph')).total, 1);
    assert.equal((await browse('office=office-house-speaker-ph&jurisdiction=jurisdiction-isabela')).total, 0);
    assert.equal((await browse('office=office-house-representative-ph&jurisdiction=jurisdiction-isabela')).total, 1);
    const boundary = { id: 'actual-end', version: 1, kind: 'correction', payload: { review, target: { type: 'tenure', id: 'tenure-marcos-president-2022' }, previousCorrectionId: null, reason: 'Synthetic actual end review', changes: { endDate: { value: '2024', precision: 'year' } }, citations: [{ id: 'end-proof', title: 'Synthetic actual end', url: 'https://example.org/end', publisher: 'Test', type: 'official_record', supports: ['endDate'], publishedDate: null }] } };
    await applyReviewedManifest(db, boundary);
    assert.equal((await browse('tenure=former')).total, 1); assert.equal((await browse('tenure=current')).total, 26);
    assert.equal((await archive.readHome()).rosters.find(roster => roster.snapshot.scope === 'executive')!.rows.length, 1);
    assert.equal((await archive.findPersonBySlug('ferdinand-marcos-jr'))?.rosterMemberships?.length, 0);
    await applyReviewedManifest(db, { ...boundary, id: 'clear-end', payload: { ...boundary.payload, previousCorrectionId: 'actual-end', changes: { endDate: null } } });
    assert.equal((await browse('tenure=former')).total, 0); assert.equal((await browse('tenure=current')).total, 27);
    await applyReviewedManifest(db, { id: 'dispute-president', version: 1, kind: 'correction', payload: { review, target: { type: 'tenure', id: 'tenure-marcos-president-2022' }, previousCorrectionId: 'clear-end', reason: 'Synthetic eligibility dispute', changes: { verificationStatus: 'disputed', disputedFacts: ['office'] }, citations: [{ id: 'office-dispute-proof', title: 'Synthetic dispute', url: 'https://example.org/dispute', publisher: 'Test', type: 'public_article', supports: ['person', 'office', 'verificationStatus', 'disputedFacts'], publishedDate: null }] } });
    assert.equal((await browse()).total, 26); assert.equal((await browse('q=Ferdinand')).total, 0); assert.equal((await browse('tenure=current')).total, 26);

    await client.batch([
      "INSERT INTO jurisdictions (id, name, kind) VALUES ('unrelated-place', 'Unrelated', 'province'), ('synthetic-region', 'Synthetic region', 'region'), ('synthetic-parent', 'Synthetic parent', 'country')",
      "INSERT INTO jurisdiction_relationships (from_id, to_id, kind) VALUES ('jurisdiction-isabela', 'synthetic-region', 'geographic'), ('synthetic-region', 'synthetic-parent', 'administrative'), ('synthetic-parent', 'synthetic-region', 'geographic')",
    ], 'write');
    // Unreviewed evidence never becomes public: each variant gets its own office and jurisdiction on the Speaker.
    const dy = 'person-faustino-bojie-dy-iii', variants = [
      { key: 'unverified', name: 'Alpha Unreviewed Office', place: 'Alpha Unreviewed Place', status: 'unverified', disputed: '[]', supports: '["person","office"]' },
      { key: 'disputed', name: 'Bravo Unreviewed Office', place: 'Bravo Unreviewed Place', status: 'disputed', disputed: '["office"]', supports: '["person","office"]' },
      { key: 'person-only', name: 'Charlie Unreviewed Office', place: 'Charlie Unreviewed Place', status: 'verified', disputed: '[]', supports: '["person"]' },
    ];
    await client.batch(variants.flatMap(v => [
      `INSERT INTO jurisdictions (id, name, kind) VALUES ('place-${v.key}', '${v.place}', 'province')`,
      `INSERT INTO offices (id, name, kind, included, jurisdiction_id) VALUES ('office-${v.key}', '${v.name}', 'elected', 1, 'place-${v.key}')`,
      `INSERT INTO tenures (id, person_id, office_id, assumption_method, verification_status, disputed_facts) VALUES ('tenure-${v.key}', '${dy}', 'office-${v.key}', 'unknown', '${v.status}', '${v.disputed}')`,
      `INSERT INTO citations (id, title, url, publisher, type) VALUES ('citation-${v.key}', 'Synthetic', 'https://example.org/${v.key}', 'Test', 'public_article')`,
      `INSERT INTO tenure_citations (tenure_id, citation_id, supports) VALUES ('tenure-${v.key}', 'citation-${v.key}', '${v.supports}')`,
    ]), 'write');
    const everyone = await browse();
    for (const v of variants) {
      assert.equal((await browse(`q=${encodeURIComponent(v.name)}`)).total, 0, v.key);
      assert.equal((await browse(`q=${encodeURIComponent(v.place)}`)).total, 0, v.key);
      assert.equal((await browse(`office=office-${v.key}`)).total, 0, v.key);
      assert.ok(!everyone.rows.find(row => row.id === dy)!.offices.includes(v.name), v.key);
      assert.ok(!everyone.offices.some(office => office.id === `office-${v.key}`), v.key);
      assert.ok(!everyone.jurisdictions.some(jurisdiction => jurisdiction.id === `place-${v.key}`), v.key);
    }
    assert.equal((await browse('q=Faustino')).total, 1);

    const choices = (await browse()).jurisdictions.map(row => row.id);
    assert.ok(!choices.includes('unrelated-place')); assert.ok(choices.includes('synthetic-region')); assert.ok(choices.includes('synthetic-parent'));
    assert.equal((await browse('jurisdiction=unrelated-place')).total, 0); assert.equal((await browse('q=Unrelated')).total, 0);
    assert.equal((await browse('q=Synthetic')).total, 0);
    assert.equal((await browse('jurisdiction=synthetic-region')).total, 1);
    assert.equal((await browse('jurisdiction=synthetic-parent')).total, 1);
    assert.equal((await browse('office=office-senator-ph&jurisdiction=synthetic-region')).total, 0);
    const replacement = JSON.parse(await readFile(new URL('stage-one-completion/13-senate-roster.json', root), 'utf8'));
    replacement.id = 'z-later-senate-review'; replacement.payload.review.reviewedAt = '2026-10-03';
    replacement.payload.members = [replacement.payload.members[0]];
    await applyReviewedManifest(db, replacement);
    assert.equal((await archive.readHome()).rosters.find(roster => roster.snapshot.scope === 'senate')?.snapshot.id, replacement.id);
    assert.equal((await browse('tenure=current')).total, 3);
    assert.equal((await archive.findPersonBySlug('risa-hontiveros'))?.rosterMemberships?.length, 0);
    const plan = await client.execute({ sql: 'EXPLAIN QUERY PLAN SELECT * FROM tenures WHERE constituency_id = ?', args: ['constituency-isabela-6'] });
    assert.ok(plan.rows.some(row => String(row.detail).includes('tenures_constituency')));
  } finally { client.close(); await rm(directory, { recursive: true, force: true }); }
});

test('former Tenure filters require a past non-disputed end', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 10, 7, 12) });
  const directory = await mkdtemp(join(tmpdir(), 'saln-former-boundary-'));
  const { client, db } = connectArchive({ url: `file:${join(directory, 'archive.db')}` });
  const cases = [
    ['future-year', '2032', false], ['current-year', '2026', false], ['current-month', '2026-11', false],
    ['today', '2026-11-07', false], ['tomorrow', '2026-11-08', false], ['past-day', '2026-11-06', false],
    ['past-month', '2026-10', false], ['past-year', '2025', false], ['unknown', null, false], ['disputed-past', '2025', true],
  ] as const;
  try {
    await migrateArchive(db);
    for (const [id, end, disputed] of cases) await applyReviewedManifest(db, { id: `person:${id}`, version: 1, kind: 'person', payload: {
      review: { reviewedAt: '2026-11-07', reviewedBy: 'Synthetic boundary review' },
      person: { id, slug: id, canonicalName: `Synthetic ${id}`, nameVariants: [] },
      jurisdictions: [], jurisdictionRelationships: [], constituencies: [], electoralTerms: [],
      offices: [{ id: 'synthetic-office', name: 'Synthetic Elected Office', kind: 'elected', included: true, jurisdictionId: null }],
      tenures: [{ id: `tenure-${id}`, personId: id, officeId: 'synthetic-office', electoralTermId: null, constituencyId: null,
        startDate: null, endDate: end === null ? null : { value: end, precision: end.length === 4 ? 'year' : end.length === 7 ? 'month' : 'day' },
        assumptionMethod: 'unknown', verificationStatus: disputed ? 'disputed' : 'verified', disputedFacts: disputed ? ['endDate'] : [],
        citations: [{ id: `evidence-${id}`, title: 'Synthetic Tenure evidence', url: 'https://example.org/tenure', publisher: 'Test', type: 'public_article', supports: ['person', 'office', 'endDate'], publishedDate: null }],
      }],
    } });
    const archive = createDbArchive(db), query = filters('tenure=former');
    const expected = ['past-day', 'past-month', 'past-year'];
    assert.deepEqual((await archive.browsePeople(query)).rows.map(row => row.id).sort(), expected);
    t.mock.timers.setTime(Date.UTC(2026, 10, 7, 16)); // Midnight on 8 November in the Philippines.
    assert.deepEqual((await archive.browsePeople(query)).rows.map(row => row.id).sort(), ['past-day', 'past-month', 'past-year', 'today']);
  } finally { client.close(); await rm(directory, { recursive: true, force: true }); }
});
