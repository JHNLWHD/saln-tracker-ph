import { useState, type ReactNode } from 'react';
import type filings from '../archive/redacted-filings.json';
import { PdfPreview } from './PdfPreview';

type Filing = (typeof filings)[number];

export function RedactedFiling({ filing, preview }: { filing: Filing; preview?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const title = `${filing.name}, ${filing.year} SALN (redacted)`;
  return <div className="space-y-2">
    <p className="archive-muted text-sm">SALN Tracker PH removed personal details from this copy. The financial figures are unchanged.</p>
    {filing.note && <p className="text-sm">{filing.note}</p>}
    <div className="profile-document-actions">
      {preview ?? <button className="archive-button archive-button-ghost" type="button" aria-expanded={open}
        aria-label={`${open ? 'Hide preview of' : 'Preview'} ${title}`} onClick={() => setOpen(!open)}>
        {open ? 'Hide preview' : 'Preview redacted PDF'}
      </button>}
      <a href={filing.path} download className="font-semibold text-ed-navy underline">Download redacted PDF</a>
      <a href={filing.source} target="_blank" rel="noopener noreferrer" className="text-ed-navy underline">{filing.sourceLabel}</a>
    </div>
    {open && <PdfPreview src={filing.path} title={title} />}
    <details className="text-sm">
      <summary className="cursor-pointer py-2 font-semibold text-ed-navy underline">Verify document</summary>
      <p>Compare the SHA-256 hash of your file with the corresponding value below. We retrieved the source scan on {filing.retrieved}.</p>
      <dl className="mt-2 space-y-1">
        <dt>Source scan</dt><dd className="break-all font-mono">{filing.originalSha256}</dd>
        <dt>Redacted PDF</dt><dd className="break-all font-mono">{filing.sha256}</dd>
      </dl>
    </details>
  </div>;
}
