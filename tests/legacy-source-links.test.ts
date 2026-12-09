import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { connectArchive } from '../app/db/client.server';
import { canonicalJson } from '../app/db/canonical';
import { applyLegacySourceLinks } from '../app/db/legacy-source-links.server';
import { readLegacyRecords } from '../app/db/legacy.server';
import { exportPublicSnapshot } from '../app/archive/snapshot.server';
import { LegacyPersonProfile } from '../app/components/LegacyRecords';
import { typedFirestoreValue } from '../scripts/legacy-capture';
import { legacyCopySchema } from '../scripts/legacy-copy';
import { migrateArchive } from '../scripts/migrate';
import { rollbackArchive } from '../scripts/migrate';
import { runLegacySourceLinkImport } from '../scripts/import-legacy-source-links';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { databaseFingerprint } from '../scripts/verify-recovery';

const original = 'https://records.example/source.pdfhttps://news.example/article';
const urls = ['https://records.example/source.pdf', 'https://news.example/article'];
const documents = ['first', 'second'].map(id => ({ id, path: `officials/${id}`, data: typedFirestoreValue({
  name: id, privateProbe: 17, saln_records: [0, 1].map(index => ({ year: 2025, source_url: original, source_description: `Original description ${index}` })),
}) }));
const captureSha256 = createHash('sha256').update(canonicalJson(documents)).digest('hex');
const manifest = (id = 'source-correction-1', overrides = {}) => ({ id, version: 1,
  captureSha256, documentId: 'first', recordIndex: 0, expectedSourceUrl: original,
  sourceUrls: urls, previousCorrectionId: null, reason: 'Separate the two recorded references', issue: 123,
  review: { reviewedAt: '2026-12-09', reviewedBy: 'Synthetic transcription reviewer' }, ...overrides,
});

async function setup() {
  const directory = await mkdtemp(join(tmpdir(), 'saln-source-links-'));
  const url = `file:${join(directory, 'archive.db')}`;
  const { client, db } = connectArchive({ url });
  await migrateArchive(db);
  await client.executeMultiple(legacyCopySchema.join(';'));
  await client.execute({ sql: 'INSERT INTO legacy_firestore_captures VALUES (?, ?, ?, ?, ?, ?, ?)', args: [captureSha256, 'saln-tracker-ph', 'public_reader', '2026-10-18T00:00:00.000Z', documents.length, '{}', canonicalJson(documents)] });
  const before = { ARCHIVE_ENVIRONMENT: process.env.ARCHIVE_ENVIRONMENT, ARCHIVE_ADAPTER: process.env.ARCHIVE_ADAPTER, TURSO_DATABASE_URL: process.env.TURSO_DATABASE_URL, TURSO_AUTH_TOKEN: process.env.TURSO_AUTH_TOKEN };
  Object.assign(process.env, { ARCHIVE_ENVIRONMENT: 'staging', ARCHIVE_ADAPTER: 'turso', TURSO_DATABASE_URL: url });
  delete process.env.TURSO_AUTH_TOKEN;
  return { client, db, url, async close() {
    client.close();
    for (const [key, value] of Object.entries(before)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
    await rm(directory, { recursive: true, force: true });
  } };
}

test('a source-link manifest changes only the exact entry projection and replays without writes', async () => {
  const state = await setup();
  try {
    const raw = (await state.client.execute('SELECT * FROM legacy_firestore_captures')).rows;
    const snapshot = await exportPublicSnapshot(state.db);
    const before = await readLegacyRecords();
    const applied = await applyLegacySourceLinks(state.db, manifest());
    assert.equal(applied.status, 'applied'); assert.equal(applied.revision, 1);
    const after = await readLegacyRecords();
    assert.ok(after && before);
    const expected = structuredClone(before);
    expected.profiles[0].saln_records[0].sourceLinks = { urls, issue: 123, ...manifest().review };
    assert.deepEqual(after, expected);
    const html = renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile: after.profiles[0] })));
    const entry = html.match(/<section\b[^>]*id="legacy-entry-1"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? '';
    assert.deepEqual([...entry.matchAll(/href="([^"]*)"/g)].map(match => match[1]), [...urls, 'https://github.com/JHNLWHD/saln-tracker-ph/issues/123']);
    assert.ok(entry.includes(original)); assert.ok(entry.includes('Original description'));
    const rows = (await state.client.execute('SELECT * FROM legacy_source_link_corrections')).rows;
    assert.equal((await applyLegacySourceLinks(state.db, manifest())).status, 'unchanged');
    assert.deepEqual((await state.client.execute('SELECT * FROM legacy_source_link_corrections')).rows, rows);
    assert.deepEqual((await state.client.execute('SELECT * FROM legacy_firestore_captures')).rows, raw);
    assert.deepEqual(await exportPublicSnapshot(state.db), snapshot);
    assert.ok(!JSON.stringify(after).includes('canonicalPayload'));
  } finally { await state.close(); }
});

test('source-link validation and exact target guards reject changes without saving partial history', async () => {
  const state = await setup();
  try {
    for (const change of [
      { sourceUrls: [] }, { sourceUrls: [urls[0], urls[0]] }, { sourceUrls: ['javascript:alert(1)'] },
      { sourceUrls: ['//other.example/path'] }, { sourceUrls: ['https:other.example/path'] },
      { sourceUrls: ['https:///other.example/path'] }, { sourceUrls: [' https://other.example/path'] },
      { sourceUrls: ['https://user:pass@other.example/path'] }, { sourceUrls: ['https://other.example/\npath'] },
      { sourceUrls: ['https://@other.example/path'] }, { sourceUrls: ['https://:@other.example/path'] },
      { sourceUrls: ['https://other.example/a\u0085b'] }, { sourceUrls: ['/a\u009fb'] },
      { sourceUrls: ['https://other.example/\ud800'] },
      { sourceUrls: ['/\\other.example/path'] }, { recordIndex: -1 }, { recordIndex: 0.5 },
      { recordIndex: 99 }, { documentId: 'missing' }, { expectedSourceUrl: 'different' },
      { expectedSourceUrl: null }, { expectedSourceUrl: '' }, { captureSha256: '0'.repeat(64) },
      { issue: '123' }, { issue: 0 }, { review: { reviewedAt: '2026-02-30', reviewedBy: 'Reviewer' } },
      { extraPrivateField: 'not public metadata' }, { previousCorrectionId: 'missing' },
    ]) await assert.rejects(applyLegacySourceLinks(state.db, manifest('invalid', change)), Error, JSON.stringify(change));
    assert.deepEqual((await state.client.execute('SELECT * FROM legacy_source_link_corrections')).rows, []);
    await state.client.execute("CREATE TRIGGER reject_source_correction BEFORE INSERT ON legacy_source_link_corrections BEGIN SELECT RAISE(ABORT, 'synthetic write failure'); END");
    await assert.rejects(applyLegacySourceLinks(state.db, manifest()), (error: unknown) => error instanceof Error && /synthetic write failure/.test(String(error.cause ?? error)));
    assert.deepEqual((await state.client.execute('SELECT * FROM legacy_source_link_corrections')).rows, []);
    await state.client.execute('DROP TRIGGER reject_source_correction');
    assert.equal((await applyLegacySourceLinks(state.db, manifest())).status, 'applied');
  } finally { await state.close(); }
});

test('successors preserve historical replay and damaged heads suppress only their own source anchors', async () => {
  const state = await setup();
  try {
    await applyLegacySourceLinks(state.db, manifest());
    await assert.rejects(applyLegacySourceLinks(state.db, manifest('source-correction-1', { reason: 'edited' })), /different content/);
    const successor = manifest('source-correction-2', { previousCorrectionId: 'source-correction-1', sourceUrls: ['https://replacement.example/report'] });
    assert.equal((await applyLegacySourceLinks(state.db, successor)).revision, 2);
    await assert.rejects(applyLegacySourceLinks(state.db, manifest('stale', { previousCorrectionId: 'source-correction-1' })), /current target head/);
    await assert.rejects(applyLegacySourceLinks(state.db, manifest('wrong-target', { documentId: 'second', previousCorrectionId: 'source-correction-2' })), /current target head/);
    await applyLegacySourceLinks(state.db, manifest('other-document', { documentId: 'second' }));
    const saved = (await state.client.execute('SELECT * FROM legacy_source_link_corrections ORDER BY id')).rows;
    assert.equal((await applyLegacySourceLinks(state.db, manifest())).status, 'unchanged');
    assert.deepEqual((await state.client.execute('SELECT * FROM legacy_source_link_corrections ORDER BY id')).rows, saved);
    assert.deepEqual((await readLegacyRecords())?.profiles[0].saln_records[0].sourceLinks?.urls, ['https://replacement.example/report']);
    await state.client.execute("UPDATE legacy_source_link_corrections SET canonical_payload = json_set(canonical_payload, '$.reason', 'out-of-band edit') WHERE id = 'source-correction-2'");
    const after = await readLegacyRecords(); assert.ok(after);
    assert.equal(after.profiles[0].saln_records[0].sourceLinks, null);
    assert.equal(after.profiles[0].saln_records[1].sourceLinks, undefined);
    assert.deepEqual(after.profiles[1].saln_records[0].sourceLinks?.urls, urls);
    const html = renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile: after.profiles[0] })));
    const entry = html.match(/<section\b[^>]*id="legacy-entry-1"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? '';
    assert.ok(!entry.includes('<a')); assert.ok(entry.includes(original)); assert.ok(entry.includes('Original description'));
    assert.ok(entry.includes('Source links unavailable.'));
    await assert.rejects(applyLegacySourceLinks(state.db, successor), /different content/);
  } finally { await state.close(); }
});

test('a misplaced or numerically damaged successor suppresses its canonical target and blocks a stale child', async () => {
  for (const [column, value] of [['record_index', '1'], ['document_id', "'second'"], ['capture_sha256', "'" + '0'.repeat(64) + "'"], ['revision', '9007199254740992'], ['record_index', '9007199254740992'], ['revision', '1.5'], ['record_index', '-1']] as const) {
    const state = await setup();
    try {
      await applyLegacySourceLinks(state.db, manifest());
      await applyLegacySourceLinks(state.db, manifest('successor', { previousCorrectionId: 'source-correction-1', sourceUrls: ['https://current.example/source'] }));
      // Fault injection bypasses storage checks to exercise damaged on-disk state.
      await state.client.execute('PRAGMA ignore_check_constraints = ON');
      await state.client.execute(`UPDATE legacy_source_link_corrections SET ${column} = ${value} WHERE id = 'successor'`);
      const after = await readLegacyRecords(); assert.ok(after);
      assert.equal(after.profiles[0].saln_records[0].sourceLinks, null, column);
      assert.equal(after.profiles[0].saln_records[1].sourceLinks, undefined, column);
      assert.equal(after.profiles[1].saln_records[0].sourceLinks, undefined, column);
      assert.equal(after.profiles.length, 2);
      const html = renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile: after.profiles[0] })));
      const entries = [...html.matchAll(/<section\b[^>]*id="legacy-entry-\d+"[^>]*>([\s\S]*?)<\/section>/g)].map(row => row[1]);
      assert.ok(!entries[0].includes('<a'));
      assert.ok(entries[0].includes(original));
      assert.ok(entries[1].includes(`href="${original}"`));
      await assert.rejects(applyLegacySourceLinks(state.db, manifest('stale-after-damage', { previousCorrectionId: 'source-correction-1' })), /Stored source-link|Invalid source-link/);
      assert.equal((await state.client.execute('SELECT count(*) AS total FROM legacy_source_link_corrections')).rows[0].total, 2);
    } finally { await state.close(); }
  }
});

test('a successor with a damaged digest and locator keeps the predecessor target and never restores obsolete links', async () => {
  const state = await setup();
  try {
    await applyLegacySourceLinks(state.db, manifest());
    await applyLegacySourceLinks(state.db, manifest('head', { previousCorrectionId: 'source-correction-1', sourceUrls: ['https://current.example/filing'] }));
    await state.client.execute({ sql: "UPDATE legacy_source_link_corrections SET record_index=1,digest=? WHERE id='head'", args: ['0'.repeat(64)] });
    const data = await readLegacyRecords(); assert.ok(data);
    assert.equal(data.profiles[0].saln_records[0].sourceLinks, null);
    assert.equal(data.profiles[0].saln_records[1].sourceLinks, undefined);
    assert.equal(data.profiles[1].saln_records[0].sourceLinks, undefined);
    await assert.rejects(applyLegacySourceLinks(state.db, manifest('stale', { previousCorrectionId: 'source-correction-1' })), /Stored source-link|Invalid source-link/);
    assert.equal((await state.client.execute('SELECT count(*) AS total FROM legacy_source_link_corrections')).rows[0].total, 2);
    // Even a self-consistent edited payload cannot move an existing predecessor chain.
    const edited = manifest('head', { recordIndex: 1, previousCorrectionId: 'source-correction-1', sourceUrls: ['https://current.example/filing'] });
    const payload = canonicalJson(edited), digest = createHash('sha256').update(payload).digest('hex');
    await state.client.execute({ sql: "UPDATE legacy_source_link_corrections SET record_index=0,canonical_payload=?,digest=? WHERE id='head'", args: [payload, digest] });
    const moved = await readLegacyRecords(); assert.ok(moved);
    assert.equal(moved.profiles[0].saln_records[0].sourceLinks, null);
    assert.equal(moved.profiles[0].saln_records[1].sourceLinks, undefined);
  } finally { await state.close(); }
});

test('changed capture bytes cannot attach a correction to a reordered same-year same-source entry', async () => {
  const state = await setup();
  try {
    await applyLegacySourceLinks(state.db, manifest());
    const changed = structuredClone(documents);
    const entries = changed[0].data as { fields: { saln_records: { values: unknown[] } } };
    entries.fields.saln_records.values.reverse();
    await state.client.execute({ sql: 'UPDATE legacy_firestore_captures SET documents_json=?', args: [canonicalJson(changed)] });
    const data = await readLegacyRecords(); assert.ok(data);
    assert.equal(data.profiles.length, 2);
    assert.equal(data.profiles[0].saln_records[0].source_description, 'Original description 1');
    for (const profile of data.profiles) {
      for (const record of profile.saln_records) {
        assert.equal(record.sourceLinks, null, 'An unverified capture cannot expose source anchors or correction attribution');
        assert.equal(record.source_url, original);
      }
      const html = renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile })));
      assert.ok(!html.includes('View source')); assert.ok(!html.includes('Correction issue'));
      assert.ok(html.includes('Original description')); assert.ok(html.includes(original));
    }
    await assert.rejects(applyLegacySourceLinks(state.db, manifest('changed-capture', { previousCorrectionId: 'source-correction-1' })), /checksum differs/);
  } finally { await state.close(); }
});

test('lossy identifiers are rejected by the actual CLI before insertion and well-formed Unicode IDs replay', async () => {
  const state = await setup(), directory = await mkdtemp(join(tmpdir(), 'saln-identifiers-'));
  try {
    const file = join(directory, 'manifest.json'), env = { TURSO_DATABASE_URL: state.url };
    for (const field of ['id', 'documentId', 'previousCorrectionId']) {
      for (const value of ['nul\u0000suffix', 'surrogate\ud800suffix']) {
        await writeFile(file, JSON.stringify({ ...manifest(), [field]: value }));
        await assert.rejects(runLegacySourceLinkImport([file, '--environment', 'local'], env), /lossless|identifier/);
      }
    }
    assert.deepEqual((await state.client.execute('SELECT * FROM legacy_source_link_corrections')).rows, []);
    const valid = manifest('unicode-\ud83d\ude00-id');
    await writeFile(file, JSON.stringify(valid));
    assert.equal((await runLegacySourceLinkImport([file, '--environment', 'local'], env)).status, 'applied');
    assert.deepEqual((await readLegacyRecords())?.profiles[0].saln_records[0].sourceLinks?.urls, urls);
    assert.equal((await runLegacySourceLinkImport([file, '--environment', 'local'], env)).status, 'unchanged');
    assert.equal((await state.client.execute('SELECT id FROM legacy_source_link_corrections')).rows[0].id, 'unicode-\ud83d\ude00-id');
  } finally { await state.close(); await rm(directory, { recursive: true, force: true }); }
});

test('invalid private application timestamps suppress a selected correction and reject its replay', async () => {
  for (const appliedAt of ['', 'not a timestamp', '2026-02-30T00:00:00.000Z', '2026-12-09T00:00:00.000Z\u0000damaged']) {
    const state = await setup();
    try {
      await applyLegacySourceLinks(state.db, manifest());
      await state.client.execute({ sql: 'UPDATE legacy_source_link_corrections SET applied_at=?', args: [appliedAt] });
      const data = await readLegacyRecords(); assert.ok(data);
      assert.equal(data.profiles[0].saln_records[0].sourceLinks, null);
      assert.equal(data.profiles[0].saln_records[1].sourceLinks, undefined);
      await assert.rejects(applyLegacySourceLinks(state.db, manifest()), /application time/);
      assert.ok(!JSON.stringify(data).includes('appliedAt'));
    } finally { await state.close(); }
  }
});

test('missing and cyclic predecessor histories never restore obsolete or raw anchors', async () => {
  for (const fault of ['missing-middle', 'orphan-only', 'cycle-with-root', 'cycle-only']) {
    const state = await setup();
    try {
      const history = [manifest('r1'), manifest('r2', { previousCorrectionId: 'r1', sourceUrls: ['https://middle.example/source'] }), manifest('r3', { previousCorrectionId: 'r2', sourceUrls: ['https://current.example/source'] })];
      for (const input of history) await applyLegacySourceLinks(state.db, input);
      await applyLegacySourceLinks(state.db, manifest('neighbor', { recordIndex: 1, sourceUrls: ['https://neighbor.example/source'] }));
      await state.client.execute('PRAGMA foreign_keys=OFF');
      if (fault.startsWith('cycle')) {
        for (const [index, previousCorrectionId] of [[1, 'r3'], [2, 'r2']] as const) {
          const payload = canonicalJson({ ...history[index], previousCorrectionId });
          await state.client.execute({ sql: 'UPDATE legacy_source_link_corrections SET previous_correction_id=?,canonical_payload=?,digest=? WHERE id=?', args: [previousCorrectionId, payload, createHash('sha256').update(payload).digest('hex'), history[index].id] });
        }
        if (fault === 'cycle-only') await state.client.execute("DELETE FROM legacy_source_link_corrections WHERE id='r1'");
      } else await state.client.execute(fault === 'missing-middle' ? "DELETE FROM legacy_source_link_corrections WHERE id='r2'" : "DELETE FROM legacy_source_link_corrections WHERE id IN ('r1','r2')");
      const data = await readLegacyRecords(); assert.ok(data);
      assert.equal(data.profiles[0].saln_records[0].sourceLinks, null, fault);
      assert.deepEqual(data.profiles[0].saln_records[1].sourceLinks?.urls, ['https://neighbor.example/source']);
      assert.equal(data.profiles[1].saln_records[0].sourceLinks, undefined);
      const html = renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile: data.profiles[0] })));
      const entries = [...html.matchAll(/<section\b[^>]*id="legacy-entry-\d+"[^>]*>([\s\S]*?)<\/section>/g)].map(row => row[1]);
      assert.ok(!entries[0].includes('<a')); assert.ok(entries[0].includes(original));
      assert.ok(entries[1].includes('href="https://neighbor.example/source"'));
      await assert.rejects(applyLegacySourceLinks(state.db, history[2]));
    } finally { await state.close(); }
  }
});

test('complete stored correction text is validated even when an embedded NUL follows a valid prefix', async () => {
  for (const field of ['id', 'capture_sha256', 'document_id', 'previous_correction_id', 'root_correction_id', 'canonical_payload', 'digest', 'record_index', 'revision']) {
    const state = await setup();
    try {
      await applyLegacySourceLinks(state.db, manifest('root'));
      const head = manifest('head', { previousCorrectionId: 'root', sourceUrls: ['https://current.example/source'] });
      await applyLegacySourceLinks(state.db, head);
      const row = (await state.client.execute("SELECT * FROM legacy_source_link_corrections WHERE id='head'")).rows[0];
      await state.client.execute('PRAGMA foreign_keys=OFF');
      await state.client.execute('PRAGMA ignore_check_constraints=ON');
      await state.client.execute({ sql: `UPDATE legacy_source_link_corrections SET ${field}=? WHERE id='head'`, args: [String(row[field]) + '\u0000damaged'] });
      const data = await readLegacyRecords(); assert.ok(data);
      assert.equal(data.profiles[0].saln_records[0].sourceLinks, null, field);
      assert.equal(data.profiles[0].saln_records[1].sourceLinks, undefined, field);
      await assert.rejects(applyLegacySourceLinks(state.db, head));
      assert.equal((await state.client.execute('SELECT count(*) AS total FROM legacy_source_link_corrections')).rows[0].total, 2);
    } finally { await state.close(); }
  }
});

test('unverifiable private capture values suppress source anchors while keeping public records readable', async () => {
  const state = await setup();
  try {
    await applyLegacySourceLinks(state.db, manifest());
    const damaged = canonicalJson(documents).replace('"value":17', '"value":1e999');
    assert.notEqual(damaged, canonicalJson(documents));
    await state.client.execute({ sql: 'UPDATE legacy_firestore_captures SET documents_json=?', args: [damaged] });
    const data = await readLegacyRecords(); assert.ok(data);
    assert.equal(data.profiles.length, 2);
    for (const profile of data.profiles) for (const record of profile.saln_records) {
      assert.equal(record.sourceLinks, null);
      assert.equal(record.source_url, original);
      assert.match(record.source_description!, /^Original description/);
    }
    assert.ok(!JSON.stringify(data).includes('privateProbe'));
    await assert.rejects(applyLegacySourceLinks(state.db, manifest('new', { previousCorrectionId: 'source-correction-1' })), /Canonical metadata/);
    assert.equal((await state.client.execute('SELECT count(*) AS total FROM legacy_source_link_corrections')).rows[0].total, 1);
  } finally { await state.close(); }
});

test('conflicting predecessor evidence cannot restore an obsolete link or suppress a healthy neighbor', async () => {
  for (const fault of ['payload', 'column', 'both']) {
    const state = await setup();
    try {
      await applyLegacySourceLinks(state.db, manifest('root'));
      await applyLegacySourceLinks(state.db, manifest('middle', { previousCorrectionId: 'root', sourceUrls: ['https://obsolete.example/source'] }));
      const head = manifest('head', { previousCorrectionId: 'middle', sourceUrls: ['https://current.example/source'] });
      await applyLegacySourceLinks(state.db, head);
      await applyLegacySourceLinks(state.db, manifest('neighbor', { recordIndex: 1, sourceUrls: ['https://neighbor.example/source'] }));
      if (fault !== 'column') {
        const payload = canonicalJson({ ...head, previousCorrectionId: 'neighbor' });
        await state.client.execute({ sql: "UPDATE legacy_source_link_corrections SET canonical_payload=?,digest=? WHERE id='head'", args: [payload, createHash('sha256').update(payload).digest('hex')] });
      }
      if (fault !== 'payload') await state.client.execute("UPDATE legacy_source_link_corrections SET previous_correction_id='neighbor' WHERE id='head'");
      const data = await readLegacyRecords(); assert.ok(data);
      assert.equal(data.profiles[0].saln_records[0].sourceLinks, null, fault);
      assert.deepEqual(data.profiles[0].saln_records[1].sourceLinks?.urls, ['https://neighbor.example/source'], fault);
      assert.equal(data.profiles[1].saln_records[0].sourceLinks, undefined);
      await assert.rejects(applyLegacySourceLinks(state.db, head));
      await assert.rejects(applyLegacySourceLinks(state.db, manifest('stale', { previousCorrectionId: 'middle' })));
    } finally { await state.close(); }
  }
});

test('complete capture values are required for annotations and new writes while historical replay stays independent', async () => {
  for (const field of ['data_sha256', 'documents_json']) {
    const state = await setup();
    try {
      const applied = manifest();
      await applyLegacySourceLinks(state.db, applied);
      await state.client.execute({ sql: `UPDATE legacy_firestore_captures SET ${field}=?`, args: [(field === 'data_sha256' ? captureSha256 : canonicalJson(documents)) + '\u0000damaged'] });
      const data = await readLegacyRecords(); assert.ok(data);
      assert.equal(data.profiles.length, 2);
      for (const profile of data.profiles) for (const record of profile.saln_records) {
        assert.equal(record.sourceLinks, null, field);
        assert.equal(record.source_url, original);
        assert.match(record.source_description!, /^Original description/);
      }
      await assert.rejects(applyLegacySourceLinks(state.db, manifest('successor', { previousCorrectionId: applied.id })));
      assert.equal((await applyLegacySourceLinks(state.db, applied)).status, 'unchanged');
      assert.equal((await state.client.execute('SELECT count(*) AS total FROM legacy_source_link_corrections')).rows[0].total, 1);
    } finally { await state.close(); }
  }
});

test('the original root binding isolates relocated targets and a damaged root reference', async () => {
  for (const fault of ['target', 'root']) {
    const state = await setup();
    try {
      await applyLegacySourceLinks(state.db, manifest('root'));
      const head = manifest('head', { previousCorrectionId: 'root', sourceUrls: ['https://current.example/source'] });
      await applyLegacySourceLinks(state.db, head);
      await applyLegacySourceLinks(state.db, manifest('neighbor', { recordIndex: 1, sourceUrls: ['https://neighbor.example/source'] }));
      if (fault === 'target') {
        const payload = canonicalJson({ ...head, recordIndex: 1 });
        await state.client.execute({ sql: "UPDATE legacy_source_link_corrections SET record_index=1,canonical_payload=?,digest=? WHERE id='head'", args: [payload, createHash('sha256').update(payload).digest('hex')] });
      } else await state.client.execute("UPDATE legacy_source_link_corrections SET root_correction_id='neighbor' WHERE id='head'");
      const data = await readLegacyRecords(); assert.ok(data);
      assert.equal(data.profiles[0].saln_records[0].sourceLinks, null, fault);
      assert.deepEqual(data.profiles[0].saln_records[1].sourceLinks?.urls, ['https://neighbor.example/source'], fault);
      await assert.rejects(applyLegacySourceLinks(state.db, head));
      await assert.rejects(applyLegacySourceLinks(state.db, manifest('stale', { previousCorrectionId: 'root' })));
    } finally { await state.close(); }
  }
});

test('invalid SQLite storage classes suppress damaged corrections and cannot acknowledge replay', async () => {
  for (const field of ['id', 'capture_sha256', 'document_id', 'record_index', 'revision', 'previous_correction_id', 'root_correction_id', 'canonical_payload', 'digest', 'applied_at']) {
    const state = await setup();
    try {
      await applyLegacySourceLinks(state.db, manifest('root'));
      const head = manifest('head', { previousCorrectionId: 'root' });
      await applyLegacySourceLinks(state.db, head);
      if (field !== 'id') await state.client.execute('PRAGMA ignore_check_constraints=ON');
      if (field === 'previous_correction_id' || field === 'root_correction_id') await state.client.execute('PRAGMA foreign_keys=OFF');
      await state.client.execute(`UPDATE legacy_source_link_corrections SET ${field}=cast(${field} as blob) WHERE id='head'`);
      const data = await readLegacyRecords(); assert.ok(data);
      assert.equal(data.profiles[0].saln_records[0].sourceLinks, null, field);
      assert.equal(data.profiles[0].saln_records[1].sourceLinks, undefined, field);
      await assert.rejects(applyLegacySourceLinks(state.db, head));
      assert.equal((await state.client.execute('SELECT count(*) AS total FROM legacy_source_link_corrections')).rows[0].total, 2);
    } finally { await state.close(); }
  }
});

test('malformed stored UTF-8 cannot abort the reader or remove neighboring public records', async () => {
  const state = await setup();
  try {
    await applyLegacySourceLinks(state.db, manifest('root'));
    const head = manifest('head', { previousCorrectionId: 'root' });
    await applyLegacySourceLinks(state.db, head);
    await state.client.execute("UPDATE legacy_source_link_corrections SET id=cast(x'61ff62' as text) WHERE id='head'");
    const result = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', "import {readLegacyRecords} from './app/db/legacy.server.ts'; process.stdout.write(JSON.stringify(await readLegacyRecords()));"], { encoding: 'utf8', env: { ...process.env, TURSO_DATABASE_URL: state.url, ARCHIVE_ENVIRONMENT: 'local', ARCHIVE_ADAPTER: 'turso' } });
    assert.equal(result.status, 0, `Reader signal ${result.signal}: ${result.stderr.slice(-1500)}`);
    const data = JSON.parse(result.stdout);
    assert.equal(data.profiles.length, 2);
    assert.equal(data.profiles[0].saln_records[0].sourceLinks, null);
    assert.equal(data.profiles[0].saln_records[1].sourceLinks, undefined);
    assert.equal(data.profiles[0].saln_records[0].source_url, original);
    await assert.rejects(applyLegacySourceLinks(state.db, head));
  } finally { await state.close(); }
});

test('new corrections require the active verified capture while old applications remain replayable', async () => {
  const state = await setup();
  try {
    await applyLegacySourceLinks(state.db, manifest());
    const nextDocuments = [...documents, { id: 'third', path: 'officials/third', data: typedFirestoreValue({ name: 'Third', saln_records: [] }) }];
    const nextDigest = createHash('sha256').update(canonicalJson(nextDocuments)).digest('hex');
    await state.client.execute({ sql: 'INSERT INTO legacy_firestore_captures VALUES (?, ?, ?, ?, ?, ?, ?)', args: [nextDigest, 'saln-tracker-ph', 'public_reader', '2026-10-19T00:00:00.000Z', 3, '{}', canonicalJson(nextDocuments)] });
    assert.equal((await applyLegacySourceLinks(state.db, manifest())).status, 'unchanged');
    await assert.rejects(applyLegacySourceLinks(state.db, manifest('inactive', { previousCorrectionId: 'source-correction-1' })), /active legacy capture/);
    const next = manifest('active', { captureSha256: nextDigest });
    await applyLegacySourceLinks(state.db, next);
    assert.equal((await readLegacyRecords())?.profiles[0].saln_records[0].sourceLinks?.issue, 123);
    // A timestamp tie is ordered by digest, exactly as on the web read path.
    await state.client.execute("UPDATE legacy_firestore_captures SET captured_at = '2026-10-19T00:00:00.000Z'");
    const activeDigest = [captureSha256, nextDigest].sort().at(-1)!;
    const inactiveDigest = activeDigest === nextDigest ? captureSha256 : nextDigest;
    await assert.rejects(applyLegacySourceLinks(state.db, manifest('tie-inactive', { captureSha256: inactiveDigest, recordIndex: 1 })), /active legacy capture/);
    await applyLegacySourceLinks(state.db, manifest('tie-active', { captureSha256: activeDigest, recordIndex: 1 }));
    await state.client.execute({ sql: "UPDATE legacy_firestore_captures SET documents_json = json_set(documents_json, '$[0].data.fields.name.value', 'Changed') WHERE data_sha256 = ?", args: [activeDigest] });
    await assert.rejects(applyLegacySourceLinks(state.db, manifest('bad-capture', { captureSha256: activeDigest, documentId: 'second' })), /checksum differs/);
  } finally { await state.close(); }
});

test('independent clients serialize competing roots, successors and identical-ID replay', async () => {
  const state = await setup(), other = connectArchive({ url: state.url });
  try {
    const roots = await Promise.allSettled([applyLegacySourceLinks(state.db, manifest('root-a')), applyLegacySourceLinks(other.db, manifest('root-b'))]);
    assert.equal(roots.filter(row => row.status === 'fulfilled').length, 1);
    for (const row of roots) if (row.status === 'rejected') assert.match(row.reason.message, /current target head/);
    const [root] = (await state.client.execute('SELECT * FROM legacy_source_link_corrections')).rows;
    assert.equal(root.revision, 1);
    const siblings = await Promise.allSettled([applyLegacySourceLinks(state.db, manifest('child-a', { previousCorrectionId: root.id })), applyLegacySourceLinks(other.db, manifest('child-b', { previousCorrectionId: root.id }))]);
    assert.equal(siblings.filter(row => row.status === 'fulfilled').length, 1);
    for (const row of siblings) if (row.status === 'rejected') assert.match(row.reason.message, /current target head/);
    assert.deepEqual((await state.client.execute('SELECT revision FROM legacy_source_link_corrections ORDER BY revision')).rows.map(row => row.revision), [1, 2]);
    const identical = manifest('identical', { recordIndex: 1 });
    const results = await Promise.all([applyLegacySourceLinks(state.db, identical), applyLegacySourceLinks(other.db, identical)]);
    assert.deepEqual(results.map(row => row.status).sort(), ['applied', 'unchanged']);
    assert.equal((await state.client.execute("SELECT count(*) AS total FROM legacy_source_link_corrections WHERE id = 'identical'")).rows[0].total, 1);
  } finally { other.client.close(); await state.close(); }
});

test('optional correction schema absence preserves legacy display but unrelated SQL failures surface', async () => {
  const state = await setup();
  try {
    const before = await readLegacyRecords();
    await state.client.execute('DROP TABLE legacy_source_link_corrections');
    assert.deepEqual(await readLegacyRecords(), before);
    await state.client.execute('CREATE TABLE legacy_source_link_corrections (capture_sha256 TEXT)');
    await assert.rejects(readLegacyRecords(), (error: unknown) => error instanceof Error && /no such column/.test(String(error.cause ?? error)));
  } finally { await state.close(); }
});

test('the new operator command rejects production or mismatched staging targets before opening input or connecting', async () => {
  const env = { TURSO_DATABASE_URL: 'libsql://production.example', TURSO_AUTH_TOKEN: 'synthetic', ARCHIVE_ENVIRONMENT: 'production' };
  await assert.rejects(runLegacySourceLinkImport(['missing.json', '--environment', 'production'], env), /Production publication requires/);
  await assert.rejects(runLegacySourceLinkImport(['missing.json', '--environment', 'staging'], { ...env, ARCHIVE_ENVIRONMENT: 'staging', STAGING_TURSO_HOST: 'different.example' }), /does not match/);
});

test('the actual issue manifest rejects a different capture and the local operator command imports an explicit synthetic manifest', async () => {
  const state = await setup();
  const directory = await mkdtemp(join(tmpdir(), 'saln-source-manifest-'));
  try {
    const exact = JSON.parse(await readFile(new URL('../data/proposed/legacy-source-links/issue-91.json', import.meta.url), 'utf8'));
    await assert.rejects(applyLegacySourceLinks(state.db, exact), /active legacy capture/);
    const file = join(directory, 'manifest.json');
    await writeFile(file, JSON.stringify(manifest()));
    const env = { TURSO_DATABASE_URL: state.url };
    assert.equal((await runLegacySourceLinkImport([file, '--environment', 'local'], env)).status, 'applied');
    assert.equal((await runLegacySourceLinkImport([file, '--environment', 'local'], env)).status, 'unchanged');
  } finally { await state.close(); await rm(directory, { recursive: true, force: true }); }
});

test('a restored local database retains the correction history, active head and exact public projection', async () => {
  const state = await setup();
  const directory = await mkdtemp(join(tmpdir(), 'saln-source-restore-'));
  try {
    await applyLegacySourceLinks(state.db, manifest());
    const successor = manifest('restored-head', { previousCorrectionId: 'source-correction-1', sourceUrls: ['https://restored.example/exact?next=https://nested.example/file'] });
    const receipt = await applyLegacySourceLinks(state.db, successor);
    const projection = await readLegacyRecords();
    const fingerprint = await databaseFingerprint(state.client);
    const file = join(directory, 'restored.db');
    await state.client.execute({ sql: 'VACUUM INTO ?', args: [file] });
    const restored = connectArchive({ url: `file:${file}` });
    try {
      assert.equal(await databaseFingerprint(restored.client), fingerprint);
      assert.equal((await applyLegacySourceLinks(restored.db, successor)).digest, receipt.digest);
      const latest = (await restored.client.execute('SELECT id, digest, revision FROM legacy_source_link_corrections ORDER BY revision DESC LIMIT 1')).rows[0];
      assert.deepEqual(latest, { id: 'restored-head', digest: receipt.digest, revision: 2 });
      process.env.TURSO_DATABASE_URL = `file:${file}`;
      assert.deepEqual(await readLegacyRecords(), projection);
    } finally { restored.client.close(); }
  } finally { await state.close(); await rm(directory, { recursive: true, force: true }); }
});

test('the additive migration upgrades an eight-migration database without changing old history and supports disposable rollback', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'saln-source-upgrade-'));
  const { client, db } = connectArchive({ url: `file:${join(directory, 'upgrade.db')}` });
  try {
    const old = join(directory, 'old-drizzle');
    await cp(new URL('../drizzle/', import.meta.url), old, { recursive: true });
    const journal = JSON.parse(await readFile(join(old, 'meta/_journal.json'), 'utf8'));
    journal.entries = journal.entries.slice(0, 8);
    await writeFile(join(old, 'meta/_journal.json'), JSON.stringify(journal));
    await migrate(db, { migrationsFolder: old });
    const history = (await client.execute('SELECT * FROM __drizzle_migrations ORDER BY created_at')).rows;
    assert.equal(history.length, 8);
    await migrateArchive(db);
    const updated = (await client.execute('SELECT * FROM __drizzle_migrations ORDER BY created_at')).rows;
    assert.deepEqual(updated.slice(0, 8), history); assert.equal(updated.length, 9);
    assert.deepEqual((await client.execute('PRAGMA foreign_key_check')).rows, []);
    await rollbackArchive(client);
    assert.equal((await client.execute("SELECT count(*) AS total FROM sqlite_schema WHERE name = 'legacy_source_link_corrections'")).rows[0].total, 0);
    await migrateArchive(db);
    assert.equal((await client.execute('SELECT count(*) AS total FROM __drizzle_migrations')).rows[0].total, 9);
  } finally { client.close(); await rm(directory, { recursive: true, force: true }); }
});
