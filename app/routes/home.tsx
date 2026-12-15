import type { Route } from './+types/home';
import { Header } from '../components/layout/Header';
import { getArchive, readLegacyRecords } from '../archive/archive.server';
import { ArchiveHome } from '../components/ArchiveHome';
import { LegacyDirectory } from '../components/LegacyRecords';
import { redirect } from 'react-router';
import { filterLegacyProfiles, hasLegacyFilters, legacyDirectoryFilters, legacyDirectoryOptions } from '../archive/legacy-directory';
import { pageMeta } from '../page-meta';
import { Streamed } from '../components/Loading';
import { directVisit, keep, stream } from '../page-data';

export { headers } from '../page-data';

export function meta({ data, location, error }: Pick<Route.MetaArgs, 'data' | 'location' | 'error'>) {
  const query = data?.query;
  const title = query ? `Find ${query} | SALN Tracker PH` : 'SALN Tracker PH | Declared assets and net worth';
  const description = 'Explore public officials and their declared assets, liabilities and net worth. Browse SALN entries and sources by year.';
  if (query || (data?.filters && hasLegacyFilters(data.filters))) return [...pageMeta(title, description), { name: 'robots', content: 'noindex,follow' }];
  return pageMeta(title, description, data && !error ? { path: '/', search: location.search } : undefined);
}
export async function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams, view = params.get('view');
  const filters = legacyDirectoryFilters(params);
  const query = filters.q;
  if (params.getAll('view').length > 1 || (view !== null && view !== 'reviewed')) throw new Response('Invalid search', { status: 400 });
  const read = async () => {
    if (view !== 'reviewed') {
      const legacy = await readLegacyRecords();
      if (legacy) return {
        legacy: { ...legacy, profiles: filterLegacyProfiles(legacy.profiles, filters) },
        options: legacyDirectoryOptions(legacy.profiles),
      };
    }
    if (query || filters.year) {
      const search = new URLSearchParams();
      if (query) search.set('q', query);
      if (filters.year) search.set('year', filters.year);
      search.set('view', 'reviewed');
      throw redirect(`/people?${search}`);
    }
    return { archive: await (await getArchive()).readHome() };
  };
  // A search may redirect, so only the plain page streams.
  const records = read();
  return keep(request, { query, filters, records: directVisit(request) && !hasLegacyFilters(filters) && view !== 'reviewed' ? stream(records) : await records });
}
export default function Home({ loaderData }: Route.ComponentProps) {
  return <>
    <Header />
    <Streamed records={loaderData.records} hero>
      {records => records.legacy ? <LegacyDirectory data={records.legacy} query={loaderData.query} filters={loaderData.filters} options={records.options} /> : <ArchiveHome data={records.archive} />}
    </Streamed>
  </>;
}
