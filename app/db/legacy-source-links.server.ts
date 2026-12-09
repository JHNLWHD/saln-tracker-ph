import { createHash } from 'node:crypto';
import { desc, sql, type SQL } from 'drizzle-orm';
import { sqliteTable, text as sqliteText, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';
import { writeArchiveTransaction, type ArchiveDatabase, type ArchiveReader, type ArchiveWriter } from './client.server';
import { legacySourceLinkCorrections } from './schema';
import { validLegacySourceLinks } from '../archive/legacy-source-links';
import { canonicalJson } from './canonical';
import { object, text } from './validation';
import type { LegacyProfile } from './legacy.server';

export interface LegacySourceLinkManifest {
  id: string;
  version: 1;
  captureSha256: string;
  documentId: string;
  recordIndex: number;
  expectedSourceUrl: string;
  sourceUrls: string[];
  previousCorrectionId: string | null;
  reason: string;
  issue: number;
  review: { reviewedAt: string; reviewedBy: string };
}

function identifier(value: unknown, path: string) {
  const result = text(value, path);
  if (/[\u0000-\u001f\u007f-\u009f\uD800-\uDFFF]/u.test(result)) throw new Error(`${path} must be a lossless Unicode identifier without controls`);
  return result;
}

export function validateLegacySourceLinkManifest(value: unknown): LegacySourceLinkManifest {
  const row = object(value, ['id', 'version', 'captureSha256', 'documentId', 'recordIndex', 'expectedSourceUrl', 'sourceUrls', 'previousCorrectionId', 'reason', 'issue', 'review'], 'legacy source links');
  const review = object(row.review, ['reviewedAt', 'reviewedBy'], 'review');
  const links = { urls: row.sourceUrls, issue: row.issue, reviewedAt: review.reviewedAt, reviewedBy: review.reviewedBy };
  if (!validLegacySourceLinks(links)) throw new Error('Invalid explicit source list or review');
  if (row.version !== 1) throw new Error('Unsupported legacy source-link version');
  if (typeof row.captureSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(row.captureSha256)) throw new Error('Invalid capture checksum');
  const documentId = identifier(row.documentId, 'documentId');
  if (documentId.includes('/')) throw new Error('Invalid legacy document ID');
  if (typeof row.recordIndex !== 'number' || !Number.isSafeInteger(row.recordIndex) || row.recordIndex < 0) throw new Error('Invalid original record index');
  if (typeof row.expectedSourceUrl !== 'string' || !row.expectedSourceUrl.length) throw new Error('An original source string is required');
  const id = identifier(row.id, 'id');
  const previousCorrectionId = row.previousCorrectionId === null ? null : identifier(row.previousCorrectionId, 'previousCorrectionId');
  if (previousCorrectionId === id) throw new Error('A correction cannot replace itself');
  return { id, version: 1, captureSha256: row.captureSha256, documentId, recordIndex: row.recordIndex,
    expectedSourceUrl: row.expectedSourceUrl, sourceUrls: [...links.urls], previousCorrectionId,
    reason: text(row.reason, 'reason'), issue: links.issue,
    review: { reviewedAt: links.reviewedAt, reviewedBy: text(links.reviewedBy, 'review.reviewedBy') } };
}

// This read model represents the optional operator-owned copy; it creates no schema.
export const preservedLegacyCaptures = sqliteTable('legacy_firestore_captures', {
  dataSha256: sqliteText('data_sha256').notNull(),
  capturedAt: sqliteText('captured_at').notNull(),
  documentsJson: sqliteText('documents_json').notNull(),
});

const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const targetKey = (value: Pick<LegacySourceLinkManifest, 'captureSha256' | 'documentId' | 'recordIndex'>) => JSON.stringify([value.captureSha256, value.documentId, value.recordIndex]);
const sameTarget = (a: LegacySourceLinkManifest, b: LegacySourceLinkManifest) => targetKey(a) === targetKey(b) && a.expectedSourceUrl === b.expectedSourceUrl;

type StoredScalar = { kind: string; value: string | null };
function storedScalar(column: AnySQLiteColumn): SQL<StoredScalar> {
  // ASCII transport preserves storage class and bytes before native UTF-8 conversion.
  return sql<string>`json_object('kind', typeof(${column}), 'bytes', hex(${column}))`.mapWith((value: string): StoredScalar => {
    const encoded = JSON.parse(value);
    try {
      return { kind: encoded.kind, value: encoded.kind === 'null' ? null : new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Buffer.from(encoded.bytes, 'hex')) };
    } catch { return { kind: encoded.kind, value: null }; }
  });
}

export async function readSelectedLegacyCapture(db: ArchiveReader) {
  const table = preservedLegacyCaptures;
  const [row] = await db.select({ dataSha256: storedScalar(table.dataSha256), capturedAt: storedScalar(table.capturedAt), documentsJson: storedScalar(table.documentsJson) })
    .from(table).orderBy(desc(table.capturedAt), desc(table.dataSha256)).limit(1);
  if (!row) return null;
  return { dataSha256: row.dataSha256.value ?? '', capturedAt: row.capturedAt.value ?? '', documentsJson: row.documentsJson.value ?? '',
    validStorage: Object.values(row).every(value => value.kind === 'text' && value.value !== null) };
}

async function readCorrections(db: ArchiveReader) {
  const table = legacySourceLinkCorrections;
  const rows = await db.select({ id: storedScalar(table.id), captureSha256: storedScalar(table.captureSha256), documentId: storedScalar(table.documentId),
    recordIndex: storedScalar(table.recordIndex), revision: storedScalar(table.revision), previousCorrectionId: storedScalar(table.previousCorrectionId), rootCorrectionId: storedScalar(table.rootCorrectionId),
    canonicalPayload: storedScalar(table.canonicalPayload), digest: storedScalar(table.digest), appliedAt: storedScalar(table.appliedAt),
  }).from(table);
  return rows.map(row => ({ id: row.id.value ?? '', captureSha256: row.captureSha256.value ?? '', documentId: row.documentId.value ?? '',
    recordIndex: row.recordIndex.value ?? '', revision: row.revision.value ?? '', previousCorrectionId: row.previousCorrectionId.value,
    rootCorrectionId: row.rootCorrectionId.value ?? '',
    canonicalPayload: row.canonicalPayload.value ?? '', digest: row.digest.value ?? '', appliedAt: row.appliedAt.value ?? '',
    validStorage: Object.entries(row).every(([key, value]) => key === 'previousCorrectionId' && value.kind === 'null'
      || value.value !== null && value.kind === (key === 'recordIndex' || key === 'revision' ? 'integer' : 'text')),
  }));
}
type StoredCorrection = Awaited<ReturnType<typeof readCorrections>>[number];

function storedInteger(value: string) {
  const number = Number(value);
  if (!/^(0|[1-9][0-9]*)$/.test(value) || !Number.isSafeInteger(number)) throw new Error('Stored source-link integer is invalid');
  return number;
}

function immutableManifest(row: StoredCorrection) {
  const manifest = validateLegacySourceLinkManifest(JSON.parse(row.canonicalPayload));
  if (canonicalJson(manifest) !== row.canonicalPayload || digest(row.canonicalPayload) !== row.digest) throw new Error('Stored source-link payload differs from its digest');
  return manifest;
}

function checkedRow(row: StoredCorrection) {
  if (!row.validStorage) throw new Error('Stored source-link storage type or text encoding is invalid');
  identifier(row.rootCorrectionId, 'Stored source-link root');
  const time = typeof row.appliedAt === 'string' ? Date.parse(row.appliedAt) : NaN;
  if (!Number.isFinite(time) || new Date(time).toISOString() !== row.appliedAt) throw new Error('Stored source-link application time is invalid');
  const manifest = immutableManifest(row), revision = storedInteger(row.revision);
  if (manifest.id !== row.id || manifest.captureSha256 !== row.captureSha256 || manifest.documentId !== row.documentId
    || manifest.recordIndex !== storedInteger(row.recordIndex) || manifest.previousCorrectionId !== row.previousCorrectionId
    || revision < 1) throw new Error('Stored source-link correction differs from its manifest');
  return { row, manifest, revision };
}

function storedTarget(row: StoredCorrection) {
  try {
    if (!/^[0-9a-f]{64}$/.test(row.captureSha256) || !row.documentId || row.documentId.includes('/')) return null;
    return { captureSha256: row.captureSha256, documentId: row.documentId, recordIndex: storedInteger(row.recordIndex) };
  } catch { return null; }
}

/** Reconcile the row's target before a damaged predecessor can redirect it. */
function identifiableTarget(row: StoredCorrection, rows: StoredCorrection[], visited = new Set<string>()): Pick<LegacySourceLinkManifest, 'captureSha256' | 'documentId' | 'recordIndex'> | null {
  if (visited.has(row.id)) return null;
  visited.add(row.id);
  let manifest: LegacySourceLinkManifest | undefined;
  try { manifest = immutableManifest(row); }
  catch { /* Placement can still be recovered from history. */ }
  const placement = storedTarget(row);
  let root: LegacySourceLinkManifest | undefined;
  try {
    const rootRow = rows.find(candidate => candidate.id === row.rootCorrectionId);
    if (rootRow) {
      const candidate = immutableManifest(rootRow);
      if (candidate.id === rootRow.id && candidate.previousCorrectionId === null) root = candidate;
    }
  } catch { /* A damaged root still leaves the row and predecessor as placement evidence. */ }
  if (root && manifest && targetKey(root) === targetKey(manifest)) return root;
  // A successor cannot move its predecessor's target, even with an edited payload.
  const previousId = manifest ? manifest.previousCorrectionId : row.previousCorrectionId;
  if (previousId !== null) {
    const parent = rows.find(candidate => candidate.id === previousId);
    const inherited = parent ? identifiableTarget(parent, rows, visited) : null;
    if (root && inherited && targetKey(root) === targetKey(inherited)) return root;
    if (manifest && inherited && targetKey(manifest) === targetKey(inherited)) return manifest;
    if (manifest && placement && targetKey(manifest) === targetKey(placement)) return manifest;
    if (inherited) return inherited;
    // Keep identifiable broken histories in their target group so validation suppresses them.
  }
  if (manifest) return manifest;
  return placement;
}

function checkHistory(head: StoredCorrection, rows: StoredCorrection[]) {
  let current = head;
  const visited = new Set<string>();
  while (true) {
    if (visited.has(current.id)) throw new Error('Invalid source-link cyclic history');
    visited.add(current.id);
    const { manifest, revision } = checkedRow(current);
    if (current.rootCorrectionId !== head.rootCorrectionId) throw new Error('Invalid source-link root binding');
    if (manifest.previousCorrectionId === null) {
      if (revision !== 1 || manifest.id !== head.rootCorrectionId) throw new Error('Invalid source-link root revision or binding');
      return visited.size;
    }
    const parent = rows.find(row => row.id === manifest.previousCorrectionId);
    if (!parent) throw new Error('Invalid source-link missing predecessor');
    const previous = checkedRow(parent);
    if (previous.revision + 1 !== revision || !sameTarget(manifest, previous.manifest)) throw new Error('Invalid source-link predecessor');
    current = parent;
  }
}

function targetHead(rows: StoredCorrection[]) {
  // Validate the entire identifiable target before selecting its current revision.
  const head = rows.map(checkedRow).sort((a, b) => a.revision - b.revision).at(-1);
  if (head && checkHistory(head.row, rows) !== rows.length) throw new Error('Invalid source-link disconnected history');
  return head;
}

function at(value: unknown, ...path: string[]): unknown {
  for (const key of path) value = value && typeof value === 'object' && !Array.isArray(value) ? Reflect.get(value, key) : undefined;
  return value;
}

async function requireActiveTarget(tx: ArchiveWriter, manifest: LegacySourceLinkManifest) {
  const capture = await readSelectedLegacyCapture(tx);
  if (capture?.dataSha256 !== manifest.captureSha256) throw new Error('Correction requires the active legacy capture');
  if (!capture.validStorage) throw new Error('Legacy capture storage is invalid');
  const documents: unknown = JSON.parse(capture.documentsJson);
  if (!Array.isArray(documents) || digest(canonicalJson(documents)) !== manifest.captureSha256) throw new Error('Legacy capture checksum differs');
  const matching = documents.filter(row => at(row, 'id') === manifest.documentId);
  if (matching.length !== 1 || at(matching[0], 'path') !== `officials/${manifest.documentId}` || at(matching[0], 'data', 'type') !== 'map') throw new Error('Legacy correction document is missing or ambiguous');
  const entries = at(matching[0], 'data', 'fields', 'saln_records', 'values');
  const entry = Array.isArray(entries) ? entries[manifest.recordIndex] : undefined;
  if (at(matching[0], 'data', 'fields', 'saln_records', 'type') !== 'array' || at(entry, 'type') !== 'map'
    || at(entry, 'fields', 'source_url', 'type') !== 'string' || at(entry, 'fields', 'source_url', 'value') !== manifest.expectedSourceUrl) throw new Error('Original source guard differs');
}

/** Only the explicit operator command calls this writer. Web requests only read. */
export async function applyLegacySourceLinks(db: ArchiveDatabase, input: unknown) {
  const manifest = validateLegacySourceLinkManifest(input);
  const canonicalPayload = canonicalJson(manifest), sha256 = digest(canonicalPayload);
  return writeArchiveTransaction(db, async tx => {
    // The small immutable history must include misplaced rows and historical predecessors.
    const rows = await readCorrections(tx);
    const existing = rows.find(row => row.id === manifest.id);
    if (existing) {
      if (existing.canonicalPayload !== canonicalPayload || existing.digest !== sha256) throw new Error('Source-link manifest ID already has different content');
      checkHistory(existing, rows);
      return { id: manifest.id, digest: sha256, revision: storedInteger(existing.revision), status: 'unchanged' as const };
    }
    await requireActiveTarget(tx, manifest);
    const targetRows: StoredCorrection[] = [];
    for (const row of rows) {
      const target = identifiableTarget(row, rows);
      if (!target) throw new Error('Stored source-link target cannot be established');
      if (targetKey(target) === targetKey(manifest)) targetRows.push(row);
    }
    const head = targetHead(targetRows);
    if ((head?.manifest.id ?? null) !== manifest.previousCorrectionId) throw new Error('Correction predecessor is not the current target head');
    if (head && !sameTarget(manifest, head.manifest)) throw new Error('Correction predecessor has a different target');
    const revision = head ? head.revision + 1 : 1;
    if (!Number.isSafeInteger(revision)) throw new Error('Invalid source-link next revision');
    await tx.insert(legacySourceLinkCorrections).values({ id: manifest.id, captureSha256: manifest.captureSha256,
      documentId: manifest.documentId, recordIndex: manifest.recordIndex, revision, previousCorrectionId: manifest.previousCorrectionId,
      rootCorrectionId: head?.row.rootCorrectionId ?? manifest.id,
      canonicalPayload, digest: sha256, appliedAt: new Date().toISOString() });
    return { id: manifest.id, digest: sha256, revision, status: 'applied' as const };
  });
}

export async function attachLegacySourceLinks(tx: ArchiveReader, captureSha256: string, profiles: LegacyProfile[], documents: unknown[], completeCapture = true) {
  let rows: StoredCorrection[];
  try { rows = await readCorrections(tx); }
  catch (error) {
    const cause = error instanceof Error ? error.cause ?? error : error;
    if (cause instanceof Error && /no such table: (?:main\.)?legacy_source_link_corrections\b/i.test(cause.message)) return;
    throw error;
  }
  let captureVerified = completeCapture && /^[a-f0-9]{64}$/.test(captureSha256);
  if (rows.length && captureVerified) {
    try { captureVerified = digest(canonicalJson(documents)) === captureSha256; }
    catch { captureVerified = false; }
  }
  if (rows.length && !captureVerified) {
    // Unverified placement cannot authorize navigation; retain recoverable public records.
    for (const profile of profiles) for (const record of profile.saln_records) record.sourceLinks = null;
    console.error('Legacy capture cannot be verified; source anchors suppressed');
    return;
  }
  const groups = new Map<string, { target: NonNullable<ReturnType<typeof identifiableTarget>>; rows: StoredCorrection[] }>();
  for (const row of rows) {
    const target = identifiableTarget(row, rows);
    if (!target) { console.error('Stored legacy source-link target is invalid'); continue; }
    if (target.captureSha256 !== captureSha256) continue;
    const key = targetKey(target), group = groups.get(key);
    if (group) group.rows.push(row);
    else groups.set(key, { target, rows: [row] });
  }
  for (const { target, rows: history } of groups.values()) {
    const record = profiles.find(profile => profile.id === target.documentId)?.saln_records[target.recordIndex];
    if (!record) continue;
    try {
      const head = targetHead(history);
      if (!head || record.source_url !== head.manifest.expectedSourceUrl) throw new Error('Stored correction source guard differs');
      record.sourceLinks = { urls: head.manifest.sourceUrls, issue: head.manifest.issue, ...head.manifest.review };
    } catch {
      record.sourceLinks = null;
      console.error('Stored legacy source-link correction is invalid; source anchors suppressed');
    }
  }
}
