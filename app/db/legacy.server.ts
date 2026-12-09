import { connectArchive, readArchiveTransaction } from './client.server';
import type { LegacySourceLinks } from '../archive/legacy-source-links';
import { attachLegacySourceLinks, readSelectedLegacyCapture } from './legacy-source-links.server';

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid stored legacy value');
  return value as Record<string, unknown>;
}
function fields(value: unknown) {
  const node = object(value);
  if (node.type !== 'map') throw new Error('Expected a stored legacy map');
  return object(node.fields);
}
function string(value: unknown): string | null {
  if (value === undefined) return null;
  const node = object(value);
  if (node.type === 'null') return null;
  if (node.type !== 'string' || typeof node.value !== 'string') throw new Error('Expected stored legacy text');
  return node.value;
}
function number(value: unknown): number | null {
  if (value === undefined) return null;
  const node = object(value);
  if (node.type === 'null') return null;
  if (node.type !== 'number' || typeof node.value !== 'number' || !Number.isFinite(node.value)) throw new Error('Expected a finite stored legacy number');
  return node.value;
}
function array(value: unknown): unknown[] {
  if (value === undefined) return [];
  const node = object(value);
  if (node.type !== 'array') return [];
  if (!Array.isArray(node.values)) throw new Error('Expected a stored legacy array');
  return node.values;
}

/** Publish only the known fields from the former public interface, never the raw capture. */
function publicProfile(value: unknown) {
  const document = object(value), id = document.id;
  if (typeof id !== 'string' || !id || id.includes('/')) throw new Error('Stored legacy profile has no document ID');
  const profile = fields(document.data);
  const storedSlug = profile.slug === undefined ? null : object(profile.slug);
  const slug = storedSlug?.type === 'string' ? string(storedSlug) || id : id, name = string(profile.name);
  if (!name) throw new Error('Stored legacy profile has no name');
  return {
    id, slug, name, position: string(profile.position), agency: string(profile.agency),
    status: string(profile.status), term_start: string(profile.term_start), term_end: string(profile.term_end),
    saln_records: array(profile.saln_records).map(value => {
      const row = fields(value), year = number(row.year);
      if (year === null || !Number.isInteger(year)) throw new Error('Stored legacy entry has no reporting year');
      return {
        year, total_assets: number(row.total_assets), total_liabilities: number(row.total_liabilities), net_worth: number(row.net_worth),
        date_filed: string(row.date_filed), status: string(row.status), source_url: string(row.source_url), source_description: string(row.source_description),
        assets: array(row.assets).map(value => { const item = fields(value); return { description: string(item.description), value: number(item.value), source: string(item.source) }; }),
        liabilities: array(row.liabilities).map(value => { const item = fields(value); return { creditor: string(item.creditor), nature: string(item.nature), balance: number(item.balance) }; }),
      };
    }),
  };
}
export type LegacyRecord = ReturnType<typeof publicProfile>['saln_records'][number] & { sourceLinks?: LegacySourceLinks | null };
export type LegacyProfile = Omit<ReturnType<typeof publicProfile>, 'saln_records'> & { saln_records: LegacyRecord[] };
export type LegacyData = { capturedAt: string; profiles: LegacyProfile[] };

export async function readLegacyRecords(): Promise<LegacyData | null> {
  if (process.env.ARCHIVE_ENVIRONMENT === 'preview' && process.env.ARCHIVE_ADAPTER === 'local') {
    const { default: saved } = await import('../../data/preview/legacy-public-2026-10-18.json');
    return { capturedAt: saved.capturedAt, profiles: structuredClone(saved.profiles) };
  }
  if (process.env.ARCHIVE_ENVIRONMENT === 'staging' && process.env.ARCHIVE_ADAPTER !== 'turso') return null;
  if ((process.env.ARCHIVE_ADAPTER ?? 'turso') !== 'turso' || !process.env.TURSO_DATABASE_URL) return null;
  const { client, db } = connectArchive({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN });
  try {
    return await readArchiveTransaction(db, async tx => {
      // ponytail: read the small preserved collection at once; paginate if its size outgrows the directory.
      const capture = await readSelectedLegacyCapture(tx);
      if (!capture) return null;
      let documents: unknown, completeCapture = capture.validStorage;
      try { documents = JSON.parse(capture.documentsJson); }
      catch (error) {
        const boundary = capture.documentsJson.indexOf('\u0000');
        if (boundary < 0) throw error;
        // Recover the former public projection only; this prefix cannot verify corrections.
        documents = JSON.parse(capture.documentsJson.slice(0, boundary));
        completeCapture = false;
      }
      if (!Array.isArray(documents)) throw new Error('Stored legacy capture has no documents');
      // A failed public projection does not remove its preserved raw document.
      const profiles: LegacyProfile[] = documents.flatMap(document => {
        try { return [publicProfile(document)]; } catch { return []; }
      });
      if (new Set(profiles.map(profile => profile.id)).size !== profiles.length) throw new Error('Stored legacy document IDs are not unique');
      await attachLegacySourceLinks(tx, capture.dataSha256, profiles, documents, completeCapture);
      return { capturedAt: capture.capturedAt, profiles };
    });
  } catch (error) {
    // Canonical-only databases and local test fixtures can predate the optional legacy copy.
    const cause = error instanceof Error ? error.cause ?? error : error;
    if (cause instanceof Error && /no such table: (?:main\.)?legacy_firestore_captures\b/i.test(cause.message)) return null;
    throw error;
  } finally { client.close(); }
}
