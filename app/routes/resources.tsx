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
    <p className="archive-muted"><Link to="/" className="underline">Find an official</Link> and select a year to see the sources. For a redacted PDF, select “Verify document” to compare SHA-256 hashes.</p>
    </div></div>
  </main><Footer /></>;
}
