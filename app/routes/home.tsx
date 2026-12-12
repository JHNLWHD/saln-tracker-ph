import type { Route } from './+types/home';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { getArchive, readLegacyRecords } from '../archive/archive.server';
import { ArchiveHome } from '../components/ArchiveHome';
import { LegacyDirectory } from '../components/LegacyRecords';
import { redirect } from 'react-router';
import { searchText } from '../archive/directory';
import { pageMeta } from '../page-meta';

export function meta({ data, location, error }: Pick<Route.MetaArgs, 'data' | 'location' | 'error'>) {
  const query = data?.query;
  const title = query ? `Find ${query} | SALN Tracker PH` : 'SALN Tracker PH | Declared assets and net worth';
  const description = 'Explore public officials and their declared assets, liabilities and net worth. Browse SALN entries and sources by year.';
  if (query) return [...pageMeta(title, description), { name: 'robots', content: 'noindex,follow' }];
  return pageMeta(title, description, data && !error ? { path: '/', search: location.search } : undefined);
}
export async function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams, view = params.get('view');
  const query = (params.get('q') ?? '').trim();
  if (params.getAll('q').length > 1 || query.length > 128 || params.getAll('view').length > 1 || (view !== null && view !== 'reviewed')) throw new Response('Invalid search', { status: 400 });
  if (view !== 'reviewed') {
    const legacy = await readLegacyRecords();
    if (legacy) return { query, legacy: { ...legacy, profiles: legacy.profiles.filter(profile => [profile.name, profile.position, profile.agency].some(value => value && searchText(value).includes(searchText(query)))) } };
  }
  if (query) throw redirect(`/people?${new URLSearchParams({ q: query, view: 'reviewed' })}`);
  return { archive: await (await getArchive()).readHome() };
}
export default function Home({ loaderData }: Route.ComponentProps) {
  return <><Header /><main id="main-content" tabIndex={-1}>{loaderData.legacy ? <LegacyDirectory data={loaderData.legacy} query={loaderData.query} /> : <ArchiveHome data={loaderData.archive} />}</main><Footer /></>;
}
