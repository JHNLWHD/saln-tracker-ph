import filings from '../archive/redacted-filings.json';
import { RedactedFiling } from '../components/RedactedFiling';
import summaries from '../archive/saln-summaries.json';
import { Link } from 'react-router';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { PageMasthead } from '../components/layout/PageMasthead';
import { pageMeta } from '../page-meta';

export function meta() {
  return pageMeta('Resources | SALN Tracker PH', 'SALN forms, source documents and guidance for reading declared totals.', { path: '/resources' });
}
export default function Resources() {
  return <><Header /><main id="main-content" tabIndex={-1}>
    <PageMasthead title="Resources" lede="Find SALN forms, guidance on requesting copies, and help reading the data." />
    <div className="archive-container py-8 md:py-10"><div className="max-w-3xl space-y-6">
    <ul className="divide-y divide-ed-rule">
      <li className="py-5 space-y-2"><h2 className="text-xl"><a className="text-ed-navy underline" href="https://csc.gov.ph/downloads/forms">Civil Service Commission forms</a></h2><p>Find SALN forms and other civil service forms on the Commission's website. Check its current guidance before using a form.</p></li>
      <li className="py-5 space-y-2"><h2 className="text-xl"><a className="text-ed-navy underline" href="https://www.ombudsman.gov.ph/request-for-copy-of-salns/">Office of the Ombudsman: request a SALN copy</a></h2><p>Check the Office's website for current guidance on requesting SALN copies.</p></li>
      <li className="py-5 space-y-2"><h2 className="text-xl"><Link className="text-ed-navy underline" to="/about">How to read the data</Link></h2><p>Learn about declared totals, reporting periods and the sources behind each entry.</p></li>
    </ul>
    <section className="space-y-2" aria-labelledby="redacted-filings">
      <h2 className="text-xl" id="redacted-filings">Individual SALNs with personal details removed</h2>
      <p>Black boxes hide details such as home addresses, children’s names and birth dates, signatures and identification numbers. Source links open the publisher’s article or the original scan and may show personal information.</p>
      <ul className="divide-y divide-ed-rule">
        {filings.map(filing => <li key={filing.path} className="space-y-2 py-4">
          <h3 className="font-semibold">{filing.name} · {filing.year}</h3>
          <RedactedFiling filing={filing} />
        </li>)}
      </ul>
    </section>
    <section className="space-y-2" aria-labelledby="saln-summaries">
      <h2 className="text-xl" id="saln-summaries">Senate and House SALN summaries</h2>
      <p>These tables show declared totals for multiple officials. Each PDF is a copy of the linked source.</p>
      <ul className="divide-y divide-ed-rule">
        {summaries.map(summary => <li key={summary.path} className="flex flex-wrap justify-between gap-2 py-3">
          <a className="font-semibold text-ed-navy underline" href={summary.path}>{summary.chamber} {summary.label ?? summary.year} (PDF)</a>
          <a className="text-ed-navy underline" href={summary.source}>View source<span className="sr-only"> for {summary.chamber} {summary.label ?? summary.year}</span></a>
        </li>)}
      </ul>
    </section>
    <p className="archive-muted">Each profile links to its available sources. Check those sources for the full declaration and its context.</p>
    </div></div>
  </main><Footer /></>;
}
