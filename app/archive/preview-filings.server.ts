import type { LegacyProfile } from '../db/legacy.server';
import filings from './redacted-filings.json';

// The saved preview predates these documents. Never change the snapshot or a database read.
export function previewProfiles(saved: LegacyProfile[]) {
  const profiles = structuredClone(saved);
  for (const filing of filings) {
    let profile = profiles.find(item => item.id === filing.profileId);
    if (!profile) {
      profile = {
        id: filing.profileId, slug: filing.profileId, name: filing.name,
        position: filing.office, agency: 'LEGISLATIVE', status: null,
        term_start: null, term_end: null, saln_records: [],
      };
      profiles.push(profile);
    }
    if (profile.saln_records.some(record => record.year === filing.year)) continue;
    profile.saln_records.push({
      year: filing.year, total_assets: filing.totalAssets, total_liabilities: filing.totalLiabilities,
      net_worth: filing.netWorth, date_filed: null, status: 'submitted',
      source_url: filing.source, source_description: `${filing.office} · ${filing.sourceLabel}`,
      assets: [], liabilities: [],
    });
  }
  return profiles;
}
