import { Link } from 'react-router';
import type { DirectoryResult } from '../archive/types';
import { FinancialTotals } from './FinancialTotals';

export function PersonRow({ person }: { person: Omit<DirectoryResult['rows'][number], 'id'> }) {
  const href = `/official/${person.slug}?view=reviewed`;
  return <article aria-label={person.canonicalName} className="official-row">
    <header>
      <h3><Link to={href} className="hover:text-ed-navy">{person.canonicalName}</Link></h3>
      <p className="archive-muted mt-1 text-sm">{person.offices.join(' · ')}</p>
    </header>
    {person.latestSummary ? <div className="space-y-2">
      <FinancialTotals summary={person.latestSummary} row />
      <p className="archive-muted text-sm">Latest declared totals · Reporting Date: <time className="whitespace-nowrap" dateTime={person.summaryReportingDate?.value}>{person.summaryReportingDate?.value}</time> ({person.summaryReportingDate?.precision} precision)</p>
    </div> : <div className="space-y-1">
      <p className="archive-label">Declared net worth</p>
      <p className="text-lg font-semibold">{(person.summaryCount ?? 0) > 1 ? 'Multiple SALN entries' : 'Totals not transcribed'}</p>
      <p className="archive-muted text-sm">{person.documentCount === 0 ? 'No SALN documents available' : (person.summaryCount ?? 0) > 1 ? 'Inspect the separate Filings for their totals.' : 'Open the acquired Source Documents to read the declared information.'}</p>
    </div>}
    <div className="official-row-meta">
      <span className="archive-muted">{person.documentCount} Source {person.documentCount === 1 ? 'Document' : 'Documents'}</span>
      <Link className="arrow-link" to={href}>View Filings<span className="sr-only"> for {person.canonicalName}</span><span aria-hidden="true">→</span></Link>
    </div>
  </article>;
}
