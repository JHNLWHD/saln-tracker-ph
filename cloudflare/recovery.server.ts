import type { Archive, ArchiveHome, DirectoryResult, PersonRecord } from '../app/archive/types';
import { searchText } from '../app/archive/directory';
import { previewProfiles } from '../app/archive/preview-filings.server';
import saved from '../data/preview/legacy-public-2026-10-18.json';
import projection from '../.data/saln.generated.json';

const { directory, home, people, matches, search, aliases } = projection as {
  aliases: { value: string; personId: string }[];
  directory: DirectoryResult;
  home: ArchiveHome;
  people: PersonRecord[];
  matches: Record<string, string[]>;
  search: Record<string, string[]>;
};

// This build is explicitly read-only. The release has no reviewed filings.
// Legacy PDFs remain available from the original /saln/ paths.
const archive: Archive = {
  async readHome() { return home; },
  async listPeople() { return people; },
  async findPersonBySlug(slug) {
    const id = aliases.find(alias => alias.value === slug)?.personId ?? slug;
    return people.find(({ person }) => person.slug === slug || person.id === id) ?? null;
  },
  async browsePeople({ q, office, jurisdiction, tenure, documents, year }) {
    const ids = matches[JSON.stringify([office, jurisdiction, tenure])] ?? [];
    const query = searchText(q);
    const rows = year || documents === 'available' ? [] : directory.rows.filter(row =>
      ids.includes(row.id) && (!query || search[row.id].some(field => searchText(field).includes(query))));
    return { ...directory, rows, total: rows.length };
  },
  async findSourceDocument() { return null; },
  async findLegacyDocument() { return null; },
};

export async function getArchive() { return archive; }
export async function readLegacyRecords() {
  return { capturedAt: saved.capturedAt, profiles: previewProfiles(saved.profiles) };
}
