import { Link } from 'react-router';
import type { LegacyData, LegacyProfile, LegacyRecord } from '../db/legacy.server';
import { FinancialTotals } from './FinancialTotals';
import { formatAmount } from '../archive/financial';
import { ArchiveTable, EmptyState, TextField } from './ui/Archive';
import { Button } from './ui/Button';
import { CollapsibleSection } from './ui/CollapsibleSection';
import { PageMasthead } from './layout/PageMasthead';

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

const filingNotes: Record<string, Record<number, React.ReactNode>> = {
  'sara-zimmerman-duterte': { 2025: <>Note: The filing date above was recorded incorrectly. The PDF shows this SALN was sworn on April 27, 2026, and lists total assets of ₱122,797,727.20. This is the original 2025 SALN. An amended version, sworn on June 26, 2026, is not on this site yet (<a className="font-semibold text-ed-navy underline" href="https://www.gmanetwork.com/news/topstories/nation/1011660/escudero-vp-sara-filed-amended-saln-after-marking-of-evidence-in-impeachment-trial/story/" target="_blank" rel="noopener noreferrer" title="Opens in a new tab">GMA News</a>).</> },
};

const agencyNames = new Map([['EXECUTIVE', 'Executive Branch'], ['LEGISLATIVE', 'Legislative Branch'], ['CONSTITUTIONAL_COMMISSION', 'Constitutional Commissions'], ['JUDICIARY', 'Judiciary']]);
const statusNames = new Map([['active', 'Current officials'], ['inactive', 'Former officials']]);
const positionRanks = new Map([['president', 0], ['vice president', 1], ['chairman', 0], ['chairperson', 0], ['ombudsman', 0], ['commissioner', 1]]);
function comparePositions(a: LegacyProfile, b: LegacyProfile) {
  const position = (profile: LegacyProfile) => (profile.position ?? '').replace(/^former\s+/i, '').trim().toLowerCase();
  const first = position(a), second = position(b);
  const rank = (value: string) => positionRanks.get(value.split(',')[0].trim()) ?? 2;
  return rank(first) - rank(second) || first.localeCompare(second, 'en-PH');
}

function LegacyRow({ profile }: { profile: LegacyProfile }) {
  const latestYear = Math.max(...profile.saln_records.map(record => record.year));
  const latest = profile.saln_records.filter(record => record.year === latestYear);
  const href = `/official/${encodeURIComponent(profile.id)}`;
  return <article aria-label={profile.name} className="official-row">
    <header><h3><Link to={href} prefetch="intent" className="hover:text-ed-navy">{profile.name}</Link></h3><p className="archive-muted mt-1 text-sm">{[profile.position, profile.agency].filter(Boolean).join(' · ')}</p></header>
    {latest.length ? <div className="space-y-4">{latest.map((record, index) => <div key={index} className="official-row-entry"><p><span className="archive-flag">{record.year}{latest.length > 1 && ` · Entry ${index + 1}`}</span></p><LegacyTotals record={record} row /></div>)}</div> : <p>No SALN entries recorded.</p>}
    <div className="official-row-meta"><span>{profile.saln_records.length} SALN {profile.saln_records.length === 1 ? 'entry' : 'entries'}</span><Link to={href} prefetch="intent" className="arrow-link">View all entries<span className="sr-only"> for {profile.name}</span><span aria-hidden="true" >→</span></Link></div>
  </article>;
}

export function LegacyDirectory({ data, query = '' }: { data: LegacyData; query?: string }) {
  const count = data.profiles.reduce((total, profile) => total + profile.saln_records.length, 0);
  const statuses = [...new Set([...statusNames.keys(), ...data.profiles.map(profile => profile.status ?? '')])];
  const agencies = [...new Set([...agencyNames.keys(), ...data.profiles.map(profile => profile.agency ?? '')])];
  return <>
    <PageMasthead variant="hero" title="Explore declared assets and net worth" lede="Browse public officials and open their SALN entries and sources.">
      <form key={query} method="get" action="/" className="flex max-w-2xl flex-wrap items-end gap-3" aria-label="Search SALNs">
        <div className="w-full sm:min-w-0 sm:flex-1"><TextField id="legacy-query" name="q" label="Name, position or agency" type="search" maxLength={128} defaultValue={query} /></div>
        <Button type="submit">Search</Button>{query && <Link to="/" className="inline-flex min-h-11 items-center">Clear search</Link>}
      </form>
    </PageMasthead>
    <div className="archive-container space-y-6 py-8 md:py-10">
    <p className="text-lg font-semibold" role="status">{data.profiles.length} {data.profiles.length === 1 ? 'profile' : 'profiles'} · {count} SALN {count === 1 ? 'entry' : 'entries'}{query && ' matching your search'}</p>
    {data.profiles.length ? <div aria-label="Officials" className="space-y-8">{statuses.map(status => {
      const profiles = data.profiles.filter(profile => (profile.status ?? '') === status);
      if (!profiles.length) return null;
      const title = statusNames.get(status) ?? (status ? `Recorded status: ${status}` : 'Status not recorded');
      return <section key={status} aria-label={title} className="space-y-4"><h2>{title}</h2>{agencies.map(agency => {
        const members = profiles.filter(profile => (profile.agency ?? '') === agency).sort((a, b) => comparePositions(a, b) || a.name.localeCompare(b.name, 'en-PH') || a.id.localeCompare(b.id));
        if (!members.length) return null;
        return <CollapsibleSection key={agency} title={agencyNames.get(agency) ?? (agency || 'Agency not recorded')} count={members.length} defaultExpanded={Boolean(query) || agency === 'EXECUTIVE' || agency === 'LEGISLATIVE'}>
          <div>{members.map(profile => <LegacyRow key={profile.id} profile={profile} />)}</div>
        </CollapsibleSection>;
      })}</section>;
    })}</div> : <EmptyState title="No matching profiles"><p>Try another name, position or agency.</p></EmptyState>}
    </div>
  </>;
}

export function LegacyPersonProfile({ profile }: { profile: LegacyProfile }) {
  const records = profile.saln_records.map((record, index) => ({ record, index })).sort((a, b) => b.record.year - a.record.year);
  return <>
    <PageMasthead before={<Link to="/" className="inline-flex min-h-11 items-center text-ed-navy underline">All profiles</Link>} title={profile.name} lede={[profile.position, profile.agency].filter(Boolean).join(' · ')}>
      <p className="archive-muted max-w-2xl">Explore declared totals and the sources for each SALN.</p>
      <dl className="page-masthead-facts">{[['SALN entries', String(records.length)], ['Recorded status', profile.status], ['Term start', profile.term_start], ['Term end', profile.term_end]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Not recorded'}</dd></div>)}</dl>
    </PageMasthead>
    <div className="archive-container pb-6 md:pb-10 [&>section:first-child]:border-t-0">
    {!records.length && <p className="pt-8 md:pt-10">No SALN entries recorded.</p>}
    {records.map(({ record, index }) => <section id={`legacy-entry-${index + 1}`} key={index} aria-labelledby={`legacy-year-${index}`} className="entry-row">
      <header className="space-y-2"><h2 id={`legacy-year-${index}`}>{record.year} SALN entry</h2>
        <p className="archive-muted text-sm">Filing date: {record.date_filed || 'Not recorded'} · Recorded status: {record.status || 'Not recorded'}</p>
        {filingNotes[profile.id]?.[record.year] && <p className="max-w-2xl text-sm">{filingNotes[profile.id][record.year]}</p>}</header>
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
