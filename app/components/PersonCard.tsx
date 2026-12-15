import { Link } from 'react-router';
import type { DirectoryResult } from '../archive/types';
import { FinancialTotals } from './FinancialTotals';
import { OfficialPortrait } from './OfficialPortrait';

const featuredCardClasses = { president: 'official-card-president', 'vice-president': 'official-card-vice-president' };

export function PersonCard({ person, featured }: {
  person: Omit<DirectoryResult['rows'][number], 'id'>;
  featured?: keyof typeof featuredCardClasses;
}) {
  const href = `/official/${person.slug}?view=reviewed`;
  const reportingDate = person.summaryReportingDate;
  const hasMultipleSummaries = (person.summaryCount ?? 0) > 1;

  return (
    <article aria-label={person.canonicalName} className={featured ? `official-card ${featuredCardClasses[featured]}` : 'official-card'}>
      <Link to={href} prefetch="intent" className="official-card-photo" aria-label={`View SALN profile for ${person.canonicalName}`}>
        <OfficialPortrait slug={person.slug} name={person.canonicalName} />
      </Link>
      <div className="official-card-content">
        <header className="official-card-heading">
          <h3><Link to={href}>{person.canonicalName}</Link></h3>
          <p className="official-card-office">{person.offices.join(' · ')}</p>
        </header>
        <div className="official-card-record space-y-2">
          {person.latestSummary ? <>
            <p className="official-card-period">
              Latest declared totals · Reporting Date: {reportingDate
                ? <><time dateTime={reportingDate.value}>{reportingDate.value}</time> ({reportingDate.precision} precision)</>
                : 'Not recorded'}
            </p>
            <FinancialTotals summary={person.latestSummary} row />
          </> : <>
            <p className="archive-label">Declared net worth</p>
            <p className="font-semibold">{hasMultipleSummaries ? 'Multiple SALN entries' : 'Totals not transcribed'}</p>
            <p className="archive-muted text-sm">{person.documentCount === 0 ? 'No SALN documents available' : hasMultipleSummaries ? 'Inspect the separate Filings for their totals.' : 'Open the acquired Source Documents to read the declared information.'}</p>
          </>}
        </div>
        <footer className="official-card-footer">
          <span className="archive-muted">{person.documentCount} Source {person.documentCount === 1 ? 'Document' : 'Documents'}</span>
          <Link className="arrow-link" to={href}>View Filings<span className="sr-only"> for {person.canonicalName}</span><span aria-hidden="true">→</span></Link>
        </footer>
      </div>
    </article>
  );
}
