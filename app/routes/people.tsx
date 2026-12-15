import { Form, Link, isRouteErrorResponse, redirect, useNavigation, useRouteError } from 'react-router';
import type { Route } from './+types/people';
import { getArchive } from '../archive/archive.server';
import { directoryFilters, directoryHref } from '../archive/directory';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { PageMasthead } from '../components/layout/PageMasthead';
import { EmptyState, TextField } from '../components/ui/Archive';
import { Button } from '../components/ui/Button';
import { DirectoryPanel } from '../components/DirectoryPanel';
import { PersonCard } from '../components/PersonCard';
import { Streamed } from '../components/Loading';
import { directVisit, keep, stream } from '../page-data';
import type { DirectoryFilters, DirectoryResult } from '../archive/types';

export { headers } from '../page-data';

export function meta({ data }: Route.MetaArgs) {
  const query = data?.filters?.q;
  return [{ title: `${query ? `Find ${query}` : 'Browse officials'} | SALN Tracker PH` }, { name: 'description', content: 'Find public officials, SALN documents and reporting periods.' }, { name: 'robots', content: 'noindex,follow' }];
}

export async function loader({ request }: Route.LoaderArgs) {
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
  const directory = (await getArchive()).browsePeople(filters);
  return keep(request, { filters, directory: directVisit(request) ? stream(directory) : await directory });
}

export default function People({ loaderData }: Route.ComponentProps) {
  const { filters } = loaderData;
  return <>
    <Header />
    <Streamed records={loaderData.directory}>{directory => <Directory filters={filters} directory={directory} />}</Streamed>
  </>;
}

function Directory({ filters, directory }: { filters: DirectoryFilters; directory: DirectoryResult }) {
  const loading = useNavigation().state !== 'idle';
  const pages = Math.max(1, Math.ceil(directory.total / directory.pageSize));
  const hasFilters = Boolean(filters.q || filters.office || filters.jurisdiction || filters.tenure || filters.documents || filters.year);
  return <>
    <PageMasthead variant="hero" context={{ left: 'Statements of Assets, Liabilities and Net Worth' }} title="Find and browse People" lede="Explore declared totals and available SALN documents. Profiles with documents appear first."><Link className="inline-flex min-h-11 items-center" to="/">Browse all officials</Link></PageMasthead>
    <div className="archive-container space-y-4 py-5 md:py-6">
      <DirectoryPanel title="Officials directory" scope={<p><strong>Coverage.</strong> Profiles in this directory have a verified tenure in an office covered by the archive. SALN documents are available for some profiles.</p>}
        status={loading ? 'Loading results…' : `${directory.total} matching ${directory.total === 1 ? 'person' : 'people'}`} filters={
        <Form method="get" action="/people" className="directory-search" key={JSON.stringify(filters)} aria-label="Directory filters">
          <input type="hidden" name="view" value="reviewed" />
          <div className="directory-search-query">
            <TextField id="directory-query" name="q" label="Name or public-office field" placeholder="e.g. mayor, senator" defaultValue={filters.q} maxLength={128} type="search" />
          </div>
          <div className="archive-field directory-search-select">
            <label htmlFor="directory-office">Office</label>
            <select id="directory-office" className="archive-input" name="office" defaultValue={filters.office}>
              <option value="">All included Offices</option>
              {directory.offices.map(office => <option key={office.id} value={office.id}>{office.name}</option>)}
            </select>
          </div>
          <div className="archive-field directory-search-select">
            <label htmlFor="directory-jurisdiction">Jurisdiction</label>
            <select id="directory-jurisdiction" className="archive-input" name="jurisdiction" defaultValue={filters.jurisdiction}>
              <option value="">All Jurisdictions</option>
              {directory.jurisdictions.map(jurisdiction => <option key={jurisdiction.id} value={jurisdiction.id}>{jurisdiction.name}</option>)}
            </select>
          </div>
          <div className="archive-field directory-search-select">
            <label htmlFor="directory-tenure">Tenure</label>
            <select id="directory-tenure" className="archive-input" name="tenure" defaultValue={filters.tenure}>
              <option value="">All verified Tenures</option>
              <option value="current">In a current reviewed roster</option>
              <option value="former">Verified past end</option>
            </select>
          </div>
          <div className="archive-field directory-search-select">
            <label htmlFor="directory-documents">Source Documents</label>
            <select id="directory-documents" className="archive-input" name="documents" defaultValue={filters.documents}>
              <option value="">Any acquisition state</option>
              <option value="available">Acquired copy</option>
              <option value="none">No document available</option>
            </select>
          </div>
          <div className="directory-search-select">
            <TextField id="directory-year" name="year" label="Reporting year" defaultValue={filters.year} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} />
          </div>
          <div className="directory-search-actions">
            <Button type="submit" loading={loading}>Search</Button>
            {hasFilters && <Link className="arrow-link" to="/people?view=reviewed">Clear filters</Link>}
          </div>
        </Form>
      }>
        <details className="mb-3 text-sm">
          <summary className="cursor-pointer py-2 font-semibold text-ed-navy">How reviewed filters work</summary>
          <p className="archive-muted max-w-prose">Current means membership in the latest reviewed Roster Snapshot for its scope. Former means a Tenure with an undisputed end before today in the Philippines, using the recorded date precision. Search uses reviewed names and public-office fields.</p>
        </details>
        <section aria-label="Directory results" aria-busy={loading}>
          {directory.rows.length ? <div className="official-grid">{directory.rows.map(person => <PersonCard key={person.id} person={person} />)}</div> : <EmptyState title="No matching People"><p>Try another name or remove a filter. This result does not establish a failure to file.</p></EmptyState>}
        </section>
        {pages > 1 && <nav aria-label="Directory pages" className="mt-4 flex flex-wrap gap-6"><p>Page {directory.page} of {pages}</p>{directory.page > 1 && <Link className="underline" to={directoryHref(filters, directory.page - 1, 'reviewed')}>Previous page</Link>}{directory.page < pages && <Link className="underline" to={directoryHref(filters, directory.page + 1, 'reviewed')}>Next page</Link>}</nav>}
      </DirectoryPanel>
    </div>
  </>;
}

export function ErrorBoundary() {
  const error = useRouteError();
  return <><Header /><main id="main-content" tabIndex={-1}><PageMasthead title={isRouteErrorResponse(error) && error.status === 400 ? 'Invalid directory filters' : 'Directory temporarily unavailable'} /><div className="archive-container space-y-3 py-8 md:py-10"><p>Check the filters or try again later.</p><Link className="underline" to="/people">Browse officials</Link></div></main><Footer /></>;
}
