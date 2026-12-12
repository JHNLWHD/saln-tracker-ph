import type { Archive } from "./types";
import { directoryPageSize } from "./directory";

/** The empty fixture preview: no records. Deployed directories use the native SQL adapter. */
export function createLocalArchive(): Archive {
  return {
    async readHome() { return { rosters: [], recentlyAdded: [] }; },
    async browsePeople() { return { rows: [], total: 0, page: 1, pageSize: directoryPageSize, offices: [], jurisdictions: [] }; },
    async listPeople() { return []; },
    async findPersonBySlug() { return null; },
    async findSourceDocument() { return null; },
    async findLegacyDocument() { return null; },
  };
}
