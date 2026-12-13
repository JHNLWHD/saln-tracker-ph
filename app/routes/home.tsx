import type { Route } from './+types/home';
import { Header } from '../components/layout/Header';
import { getArchive, readLegacyRecords } from '../archive/archive.server';
import { ArchiveHome } from '../components/ArchiveHome';
import { LegacyDirectory } from '../components/LegacyRecords';
import { redirect } from 'react-router';
import { searchText } from '../archive/directory';
import { pageMeta } from '../page-meta';
import { Streamed } from '../components/Loading';
import { directVisit, keep, stream } from '../page-data';

export { headers } from '../page-data';

export function meta({ data, location, error }: Pick<Route.MetaArgs, 'data' | 'location' | 'error'>) {
  const query = data?.query;
  const title = query ? `Find ${query} | SALN Tracker PH` : 'SALN Tracker PH | Declared assets and net worth';
  const description = 'Explore public officials and their declared assets, liabilities and net worth. Browse SALN entries and sources by year.';
  if (query) return [...pageMeta(title, description), { name: 'robots', content: 'noindex,follow' }];
  return pageMeta(title, description, data && !error ? { path: '/', search: location.search } : undefined);
}
// Agencies people search by short name; profiles hold only the full name inside `position`.
const agencyShortNames = [['Commission on Elections', 'COMELEC'], ['Commission on Audit', 'COA'], ['Civil Service Commission', 'CSC'], ['Commission on Human Rights', 'CHR']] as const;
const searchable = (profile: { name: string; position?: string | null; agency?: string | null }) => {
  const values = [profile.name, profile.position, profile.agency];
  for (const [full, short] of agencyShortNames) if (profile.position && searchText(profile.position).includes(searchText(full))) values.push(short);
  return values;
};

export async function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams, view = params.get('view');
  const query = (params.get('q') ?? '').trim();
  if (params.getAll('q').length > 1 || query.length > 128 || params.getAll('view').length > 1 || (view !== null && view !== 'reviewed')) throw new Response('Invalid search', { status: 400 });
  const read = async () => {
    if (view !== 'reviewed') {
      const legacy = await readLegacyRecords();
      if (legacy) return { legacy: { ...legacy, profiles: legacy.profiles.filter(profile => searchable(profile).some(value => value && searchText(value).includes(searchText(query)))) } };
    }
    if (query) throw redirect(`/people?${new URLSearchParams({ q: query, view: 'reviewed' })}`);
    return { archive: await (await getArchive()).readHome() };
  };
  // A search may redirect, so only the plain page streams.
  const records = read();
  return keep(request, { query, records: directVisit(request) && !query && view !== 'reviewed' ? stream(records) : await records });
}
export default function Home({ loaderData }: Route.ComponentProps) {
  return <>
    <Header />
    <Streamed records={loaderData.records} hero>
      {records => records.legacy ? <LegacyDirectory data={records.legacy} query={loaderData.query} /> : <ArchiveHome data={records.archive} />}
    </Streamed>
  </>;
}
