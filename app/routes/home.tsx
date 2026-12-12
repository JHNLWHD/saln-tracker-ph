import type { Route } from './+types/home';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { getArchive, readLegacyRecords } from '../archive/archive.server';
import { ArchiveHome } from '../components/ArchiveHome';
import { LegacyDirectory } from '../components/LegacyRecords';
import { redirect } from 'react-router';
import { searchText } from '../archive/directory';
import { pageMeta } from '../page-meta';
import { deferred, Streamed, type Streamable } from '../components/PendingPage';
import type { ArchiveHome as HomeData } from '../archive/types';
import type { LegacyData } from '../db/legacy.server';

type Records = { query: string; legacy: LegacyData; archive?: undefined } | { query?: undefined; legacy?: undefined; archive: HomeData };

export function meta({ data, location, error }: Pick<Route.MetaArgs, 'data' | 'location' | 'error'>) {
  const query = data && 'query' in data ? data.query : undefined;
  const title = query ? `Find ${query} | SALN Tracker PH` : 'SALN Tracker PH | Declared assets and net worth';
  const description = 'Explore public officials and their declared assets, liabilities and net worth. Browse SALN entries and sources by year.';
  if (query) return [...pageMeta(title, description), { name: 'robots', content: 'noindex,follow' }];
  return pageMeta(title, description, data && !error ? { path: '/', search: location.search } : undefined);
}
export async function loader({ request }: Route.LoaderArgs): Promise<Streamable<Records>> {
  const params = new URL(request.url).searchParams, view = params.get('view');
  const query = (params.get('q') ?? '').trim();
  if (params.getAll('q').length > 1 || query.length > 128 || params.getAll('view').length > 1 || (view !== null && view !== 'reviewed')) throw new Response('Invalid search', { status: 400 });
  const read = async (): Promise<Records> => {
    if (view !== 'reviewed') {
      const legacy = await readLegacyRecords();
      if (legacy) return { query, legacy: { ...legacy, profiles: legacy.profiles.filter(profile => [profile.name, profile.position, profile.agency].some(value => value && searchText(value).includes(searchText(query)))) } };
    }
    if (query) throw redirect(`/people?${new URLSearchParams({ q: query, view: 'reviewed' })}`);
    return { archive: await (await getArchive()).readHome() };
  };
  // A search may still redirect, so only the unsearched page starts its response before the records are read.
  return query ? read() : { pending: deferred(read()) };
}
// Awaiting here keeps a slow client navigation pending, so the delayed placeholders cover it instead of flashing.
export async function clientLoader({ serverLoader }: Route.ClientLoaderArgs): Promise<Streamable<Records>> {
  const data = await serverLoader();
  return data.pending ? await data.pending : data;
}
export default function Home({ loaderData }: Route.ComponentProps) {
  const records = (data: Records) => data.legacy ? <LegacyDirectory data={data.legacy} query={data.query} /> : <ArchiveHome data={data.archive} />;
  return <><Header />{loaderData.pending ? <Streamed resolve={loaderData.pending}>{records}</Streamed> : <><main id="main-content" tabIndex={-1}>{records(loaderData)}</main><Footer /></>}</>;
}
