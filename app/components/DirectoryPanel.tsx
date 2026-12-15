import { useId, type ReactNode } from 'react';

export function DirectoryPanel({ title, scope, status, filters, children }: {
  title: string;
  scope: ReactNode;
  status: ReactNode;
  filters: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  return <>
    <aside className="directory-scope" aria-label="Directory coverage">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5m0-8h.01" />
      </svg>
      <div>{scope}</div>
    </aside>
    <section className="directory-panel" aria-labelledby={titleId}>
      <header className="directory-panel-header">
        <h2 id={titleId}>{title}</h2>
        <p className="directory-panel-status" role="status" aria-live="polite">{status}</p>
      </header>
      <div className="directory-toolbar">{filters}</div>
      <div className="directory-panel-body">{children}</div>
    </section>
  </>;
}
