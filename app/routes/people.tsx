import { Form, Link, isRouteErrorResponse, redirect, useNavigation, useRouteError } from 'react-router';
import type { Route } from './+types/people';
import { getArchive } from '../archive/archive.server';
import { directoryFilters, directoryHref } from '../archive/directory';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { PageMasthead } from '../components/layout/PageMasthead';
import { EmptyState, TextField } from '../components/ui/Archive';
import { Button } from '../components/ui/Button';
import { PersonRow } from '../components/PersonRow';
import { deferred, Streamed, type Streamable } from '../components/PendingPage';
import type { DirectoryFilters, DirectoryResult } from '../archive/types';

type Results = { filters: DirectoryFilters; directory: DirectoryResult };

export function meta({ data }: Route.MetaArgs) {
  const query = data?.filters?.q;
  return [{ title: `${query ? `Find ${query}` : 'Browse officials'} | SALN Tracker PH` }, { name: 'description', content: 'Find public officials, SALN documents and reporting periods.' }, { name: 'robots', content: 'noindex,follow' }];
}

export async function loader({ request }: Route.LoaderArgs): Promise<Streamable<Results, { filters: DirectoryFilters }>> {
  const params = new URL(request.url).searchParams;
  const view = params.get('view');
  if (params.getAll('view').length > 1 || (view !== null && view !== 'reviewed')) throw new Response('Invalid directory view', { status: 400 });
  params.delete('view');
  let filters;
  try { filters = directoryFilters(params); }
  catch { throw new Response('Invalid directory filters', { status: 400 }); }
  // Preserve existing links that use reviewed office, tenure, document or period filters.
  if (view !== 'reviewed' && [...params.keys()].every(key => key === 'q')) {
    throw redirect(`/${params.size ? `?${params}` : ''}`, 301);
  }
  const archive = await getArchive();
  return { filters, pending: deferred(archive.browsePeople(filters).then(directory => ({ filters, directory }))) };
}
// Awaiting here keeps a slow client navigation pending, so the delayed placeholders cover it instead of flashing.
export async function clientLoader({ serverLoader }: Route.ClientLoaderArgs): Promise<Streamable<Results, { filters: DirectoryFilters }>> {
  const data = await serverLoader();
  return data.pending ? await data.pending : data;
}

export default function People({ loaderData }: Route.ComponentProps) {
  return <><Header />{loaderData.pending ? <Streamed resolve={loaderData.pending}>{results => <Directory {...results} />}</Streamed> : <><main id="main-content" tabIndex={-1}><Directory {...loaderData} /></main><Footer /></>}</>;
}

function Directory({ filters, directory }: Results) {
  const loading = useNavigation().state !== 'idle';
  const pages = Math.max(1, Math.ceil(directory.total / directory.pageSize));
  return <>
    <PageMasthead title="Find and browse People" lede="Explore declared totals and available SALN documents. Profiles with documents appear first."><Link className="inline-flex min-h-11 items-center text-ed-navy underline" to="/">Browse all officials</Link></PageMasthead>
    <div className="archive-container space-y-6 py-8 md:py-10">
    <Form method="get" action="/people" className="space-y-4" key={JSON.stringify(filters)} aria-label="Directory filters">
      <input type="hidden" name="view" value="reviewed" />
      <div className="flex flex-wrap items-end gap-3"><div className="min-w-0 flex-1"><TextField id="directory-query" name="q" label="Name or public-office field" defaultValue={filters.q} maxLength={128} type="search" /></div><Button type="submit" loading={loading}>Find People</Button></div>
      <details open={Boolean(filters.office || filters.jurisdiction || filters.tenure || filters.documents || filters.year)} className="border border-ed-rule bg-ed-paper-2 px-4">
        <summary className="cursor-pointer py-3 font-semibold text-ed-navy">Filter by Office, reporting year and Source Documents</summary>
      <div className="grid gap-4 pb-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="archive-field">Office<select className="archive-input" name="office" defaultValue={filters.office}><option value="">All included Offices</option>{directory.offices.map(office => <option key={office.id} value={office.id}>{office.name}</option>)}</select></label>
        <label className="archive-field">Jurisdiction<select className="archive-input" name="jurisdiction" defaultValue={filters.jurisdiction}><option value="">All Jurisdictions</option>{directory.jurisdictions.map(jurisdiction => <option key={jurisdiction.id} value={jurisdiction.id}>{jurisdiction.name}</option>)}</select></label>
        <label className="archive-field">Tenure<select className="archive-input" name="tenure" defaultValue={filters.tenure}><option value="">All verified Tenures</option><option value="current">In a current reviewed roster</option><option value="former">Verified past end</option></select></label>
        <label className="archive-field">Source Documents<select className="archive-input" name="documents" defaultValue={filters.documents}><option value="">Any acquisition state</option><option value="available">Acquired copy</option><option value="none">No document available</option></select></label>
        <TextField id="directory-year" name="year" label="Reporting year" defaultValue={filters.year} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} />
      </div>
      <p className="archive-muted pb-4 text-sm">Current means membership in the latest reviewed Roster Snapshot for its scope. An unknown actual end does not establish current officeholding. Former requires an end before today in the Philippines. It must be past at its recorded precision and must not be disputed. Search uses reviewed names and public-office fields, rather than document text or financial amounts.</p>
      <div className="flex items-center gap-4 pb-4"><Button type="submit" variant="ghost" loading={loading}>Apply filters</Button><Link className="underline text-ed-navy" to="/people?view=reviewed">Clear filters</Link></div>
      </details>
    </Form>
    <div role="status" aria-live="polite">{directory.total} matching {directory.total === 1 ? 'Person' : 'People'}</div>
    <section aria-label="Directory results" aria-busy={loading}>
      {directory.rows.length ? <div className="border-t border-ed-ink">{directory.rows.map(person => <PersonRow key={person.id} person={person} />)}</div> : <EmptyState title="No matching People"><p>Try another name or remove a filter. This result does not establish a failure to file.</p></EmptyState>}
    </section>
    {pages > 1 && <nav aria-label="Directory pages" className="flex gap-6"><p>Page {directory.page} of {pages}</p>{directory.page > 1 && <Link className="underline" to={directoryHref(filters, directory.page - 1, 'reviewed')}>Previous page</Link>}{directory.page < pages && <Link className="underline" to={directoryHref(filters, directory.page + 1, 'reviewed')}>Next page</Link>}</nav>}
    </div>
  </>;
}

export function ErrorBoundary() {
  const error = useRouteError();
  return <><Header /><main id="main-content" tabIndex={-1}><PageMasthead title={isRouteErrorResponse(error) && error.status === 400 ? 'Invalid directory filters' : 'Directory temporarily unavailable'} /><div className="archive-container space-y-3 py-8 md:py-10"><p>Check the filters or try again later.</p><a className="mr-6 underline" href="">Try again</a><Link className="underline" to="/people">Browse officials</Link></div></main><Footer /></>;
}
