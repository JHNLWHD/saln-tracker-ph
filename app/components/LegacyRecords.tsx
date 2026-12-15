import { Link } from 'react-router';
import type { LegacyData, LegacyProfile, LegacyRecord } from '../db/legacy.server';
import { FinancialTotals } from './FinancialTotals';
import { formatAmount } from '../archive/financial';
import { hasLegacyFilters, legacyBranchNames, legacyDirectoryOptions, legacyStatusNames, type LegacyDirectoryFilters, type LegacyDirectoryOptions } from '../archive/legacy-directory';
import { ArchiveTable, EmptyState } from './ui/Archive';
import { CollapsibleSection } from './ui/CollapsibleSection';
import { PageMasthead } from './layout/PageMasthead';
import { OfficialPortrait } from './OfficialPortrait';
import { LegacyFilters } from './LegacyFilters';
import { DirectoryPanel } from './DirectoryPanel';

const decimalFormat = new Intl.NumberFormat('en-PH', { useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2 });
const decimalAmount = (value: number | null) => value === null ? null : decimalFormat.format(value);
const amount = (value: number | null) => value === null ? 'Not recorded' : formatAmount(decimalFormat.format(value));

function LegacyTotals({ record, row = false }: { record: LegacyRecord; row?: boolean }) {
  return <FinancialTotals summary={{ totalAssets: decimalAmount(record.total_assets), totalLiabilities: decimalAmount(record.total_liabilities), declaredNetWorth: decimalAmount(record.net_worth) }} row={row} />;
}
function sourceHref(value: string) {
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return undefined;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? value : undefined; }
  catch { return undefined; }
}
function LegacySourceLinks({ reference }: { reference: string }) {
  // Keep nested query/fragment URLs and schemes after =, : or / inside their URL.
  const links = reference.split(/\s+(?=https?:\/\/[^\s/?#]+)|(?<![=:/]|[?#]\S*)(?=https?:\/\/[^\s/?#]+)/i).map(sourceHref).filter(href => href !== undefined);
  return links.length ? <>{links.map((href, index) => <p key={`${index}:${href}`}><a className="inline-flex min-h-11 items-center break-all font-semibold text-ed-navy underline" href={href} target="_blank" rel="noopener noreferrer" title="Opens in a new tab">{links.length === 1 ? 'View source' : `View source ${index + 1}`}</a></p>)}</> : <p>Source reference</p>;
}

const positionRanks = new Map([['president', 0], ['vice president', 1], ['chairman', 0], ['chairperson', 0], ['ombudsman', 0], ['commissioner', 1]]);
function comparePositions(a: LegacyProfile, b: LegacyProfile) {
  const position = (profile: LegacyProfile) => (profile.position ?? '').replace(/^former\s+/i, '').trim().toLowerCase();
  const first = position(a), second = position(b);
  const rank = (value: string) => positionRanks.get(value.split(',')[0].trim()) ?? 2;
  return rank(first) - rank(second) || first.localeCompare(second, 'en-PH');
}

type ExecutiveRole = 'president' | 'vice-president';

function executiveRole(profile: LegacyProfile): ExecutiveRole | undefined {
  if (profile.status !== 'active' || profile.agency !== 'EXECUTIVE') return;
  const position = profile.position?.trim().toLowerCase();
  if (position === 'president') return 'president';
  if (position === 'vice president') return 'vice-president';
}

function LegacyCard({ profile, year, featured }: { profile: LegacyProfile; year: string; featured?: ExecutiveRole }) {
  const reportingYear = year ? Number(year) : Math.max(...profile.saln_records.map(record => record.year));
  const records = profile.saln_records.filter(record => record.year === reportingYear);
  const href = `/official/${encodeURIComponent(profile.id)}`;
  const Heading = featured ? 'h2' : 'h4';
  return <article aria-label={profile.name} className={featured ? `official-card official-card-${featured}` : 'official-card'}>
    <div className="official-card-photo"><OfficialPortrait slug={profile.id} name={profile.name} /></div>
    <div className="official-card-content">
      <header className="official-card-heading">
        <Heading><Link to={href} prefetch="intent">{profile.name}</Link></Heading>
        <p className="official-card-office">{[profile.position, profile.agency].filter(Boolean).join(' · ')}</p>
      </header>
      {records.length ? records.map((record, index) => <div key={index} className="official-card-record">
        <p className="official-card-period">{record.year}{records.length > 1 && ` · Entry ${index + 1}`}</p>
        <LegacyTotals record={record} row />
      </div>) : <div className="official-card-record"><p>No SALN entries recorded.</p></div>}
      <div className="official-card-footer">
        <span>{profile.saln_records.length} SALN {profile.saln_records.length === 1 ? 'entry' : 'entries'}{year && ' total'}</span>
        <Link to={href} prefetch="intent" className="arrow-link">View entries<span className="sr-only"> for {profile.name}</span><span aria-hidden="true">→</span></Link>
      </div>
    </div>
  </article>;
}

function featuredExecutives(profiles: LegacyProfile[]) {
  const presidents = profiles.filter(profile => executiveRole(profile) === 'president');
  const vicePresidents = profiles.filter(profile => executiveRole(profile) === 'vice-president');
  if (presidents.length === 1 && vicePresidents.length === 1) {
    return { president: presidents[0], vicePresident: vicePresidents[0] };
  }
}

export function LegacyDirectory({ data, query = '', filters = { q: query, branch: '', status: '', year: '' }, options }: {
  data: LegacyData;
  query?: string;
  filters?: LegacyDirectoryFilters;
  options?: LegacyDirectoryOptions;
}) {
  const count = data.profiles.reduce((total, profile) => total + (filters.year
    ? profile.saln_records.filter(record => String(record.year) === filters.year).length
    : profile.saln_records.length), 0);
  const filtered = hasLegacyFilters(filters);
  const featured = filtered ? undefined : featuredExecutives(data.profiles);
  const directoryProfiles = featured
    ? data.profiles.filter(profile => profile !== featured.president && profile !== featured.vicePresident)
    : data.profiles;
  const statuses = [...new Set([...legacyStatusNames.keys(), ...directoryProfiles.map(profile => profile.status ?? '')])];
  const agencies = [...new Set([...legacyBranchNames.keys(), ...directoryProfiles.map(profile => profile.agency ?? '')])];
  const directoryOptions = options ?? legacyDirectoryOptions(data.profiles);
  const newestYear = directoryOptions.year[0]?.label;
  const oldestYear = directoryOptions.year.at(-1)?.label;
  const yearRange = newestYear === oldestYear
    ? newestYear && `Reporting year ${newestYear}`
    : `Reporting years ${oldestYear}–${newestYear}`;

  return <>
    <PageMasthead variant="hero" title="Explore declared assets and net worth" lede="Browse public officials and open their SALN entries and sources." context={{ left: 'Statements of Assets, Liabilities and Net Worth', right: yearRange }} />
    <div className="archive-container space-y-6 py-5 md:py-7">
      {featured && <section aria-label="Executive Branch">
        <div className="official-featured">
          <LegacyCard profile={featured.president} year="" featured="president" />
          <LegacyCard profile={featured.vicePresident} year="" featured="vice-president" />
        </div>
      </section>}
      <DirectoryPanel
        title="Officials directory"
        scope={<p><strong>Archive coverage.</strong> Coverage varies by official and reporting year. Figures reflect what officials declared in the available SALNs.</p>}
        status={<>{data.profiles.length} {data.profiles.length === 1 ? 'profile' : 'profiles'} · {count} SALN {count === 1 ? 'entry' : 'entries'}{filtered && ' matching your search'}</>}
        filters={<LegacyFilters filters={filters} options={directoryOptions} />}
      >
        {directoryProfiles.length ? <div aria-label="Officials" className="space-y-6">{statuses.map(status => {
          const profiles = directoryProfiles.filter(profile => (profile.status ?? '') === status);
          if (!profiles.length) return null;
          const title = legacyStatusNames.get(status) ?? (status ? `Recorded status: ${status}` : 'Status not recorded');
          return <section key={status} aria-label={title} className="space-y-2"><h3 className="official-status-heading">{title}</h3>{agencies.map(agency => {
            const members = profiles.filter(profile => (profile.agency ?? '') === agency).sort((a, b) => comparePositions(a, b) || a.name.localeCompare(b.name, 'en-PH') || a.id.localeCompare(b.id));
            if (!members.length) return null;
            return <CollapsibleSection key={agency} title={legacyBranchNames.get(agency) ?? (agency || 'Agency not recorded')} count={members.length} className="official-group" defaultExpanded={filtered || agency === 'EXECUTIVE' || agency === 'LEGISLATIVE'}>
              <div className="official-grid">{members.map(profile => <LegacyCard key={profile.id} profile={profile} year={filters.year} />)}</div>
            </CollapsibleSection>;
          })}</section>;
        })}</div> : data.profiles.length === 0 && <EmptyState title="No matching profiles"><p>Try another search or clear a filter.</p></EmptyState>}
      </DirectoryPanel>
    </div>
  </>;
}

export function LegacyPersonProfile({ profile }: { profile: LegacyProfile }) {
  const records = profile.saln_records.map((record, index) => ({ record, index })).sort((a, b) => b.record.year - a.record.year);
  return <>
    <PageMasthead before={<Link to="/" className="inline-flex min-h-11 items-center text-ed-navy underline">All profiles</Link>} title={profile.name} lede={[profile.position, profile.agency].filter(Boolean).join(' · ')} aside={<OfficialPortrait slug={profile.id} name={profile.name} withCredit />}>
      <p className="archive-muted max-w-2xl">Explore declared totals and the sources for each SALN.</p>
      <dl className="page-masthead-facts">{[['SALN entries', String(records.length)], ['Recorded status', profile.status], ['Term start', profile.term_start], ['Term end', profile.term_end]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Not recorded'}</dd></div>)}</dl>
    </PageMasthead>
    <div className="archive-container pb-6 md:pb-10 [&>section:first-child]:border-t-0">
    {!records.length && <p className="pt-8 md:pt-10">No SALN entries recorded.</p>}
    {records.map(({ record, index }) => <section id={`legacy-entry-${index + 1}`} key={index} aria-labelledby={`legacy-year-${index}`} className="entry-row">
      <header className="space-y-2"><h2 id={`legacy-year-${index}`}>{record.year} SALN entry</h2>
        <p className="archive-muted text-sm">Filing date: {record.date_filed || 'Not recorded'} · Recorded status: {record.status || 'Not recorded'}</p></header>
      <div className="min-w-0 space-y-5">
      <LegacyTotals record={record} />
      {record.source_url ? <div className="space-y-1"><LegacySourceLinks reference={record.source_url} /><p className="archive-muted text-sm">{record.source_description || 'No source description recorded'}</p><p className="break-all text-xs">{record.source_url}</p></div> : <p className="archive-muted">No source link recorded.</p>}
      <details><summary className="cursor-pointer py-2 font-semibold text-ed-navy underline">Recorded items · {record.assets.length} {record.assets.length === 1 ? 'asset' : 'assets'} · {record.liabilities.length} {record.liabilities.length === 1 ? 'liability' : 'liabilities'}</summary>
        <div className="mt-3 space-y-5">
          {record.assets.length ? <ArchiveTable caption="Assets"><thead><tr><th scope="col">Description</th><th scope="col">Value</th><th scope="col">Source note</th></tr></thead><tbody>{record.assets.map((item, index) => <tr key={index}><td>{item.description || 'Not recorded'}</td><td className="archive-figure">{amount(item.value)}</td><td>{item.source || 'Not recorded'}</td></tr>)}</tbody></ArchiveTable> : <p>No asset items recorded.</p>}
          {record.liabilities.length ? <ArchiveTable caption="Liabilities"><thead><tr><th scope="col">Creditor</th><th scope="col">Nature</th><th scope="col">Balance</th></tr></thead><tbody>{record.liabilities.map((item, index) => <tr key={index}><td>{item.creditor || 'Not recorded'}</td><td>{item.nature || 'Not recorded'}</td><td className="archive-figure">{amount(item.balance)}</td></tr>)}</tbody></ArchiveTable> : <p>No liability items recorded.</p>}
        </div>
      </details>
      </div>
    </section>)}
    </div>
  </>;
}
