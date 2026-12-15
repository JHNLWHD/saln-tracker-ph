import { createContext, useContext, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { PdfPreview } from './PdfPreview';
import { Button } from './ui/Button';

export type PreviewSource = { entryId: string; year: string; src: string; title: string; label?: string };
type TimelineItem = { year: string; href: string; count: number; preview?: PreviewSource };

const PreviewContext = createContext<{
  selected?: PreviewSource;
  panelId: string;
  inlinePanel: ReactNode;
  toggle: (source: PreviewSource, button: HTMLButtonElement) => void;
} | null>(null);

function sameSource(selected: PreviewSource | undefined, source: PreviewSource) {
  return selected?.entryId === source.entryId && selected.src === source.src;
}

export function ProfileTimeline({ items, children }: { items: TimelineItem[]; children: ReactNode }) {
  const panelId = useId();
  const list = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const [wide, setWide] = useState(false);
  const [hash, setHash] = useState('');
  // A specific PDF overrides the year's default. Closing the pane clears both.
  const [selection, setSelection] = useState<PreviewSource | null>();
  const firstPreview = items.find(item => item.preview)?.preview;
  const period = items.find(item => item.href === hash);
  const automatic = wide && selection === undefined && !!firstPreview;
  const selected = automatic ? (period ? period.preview : firstPreview) : selection ?? undefined;
  const year = selected?.year ?? (automatic ? period?.year : undefined);
  const split = wide && !!year;
  const activeYear = year ?? period?.year;

  useEffect(() => {
    const media = window.matchMedia('(min-width: 64rem)');
    const update = () => setWide(media.matches);
    const navigate = () => {
      setHash(window.location.hash);
      setSelection(undefined);
    };
    update();
    navigate();
    media.addEventListener('change', update);
    window.addEventListener('hashchange', navigate);
    return () => {
      media.removeEventListener('change', update);
      window.removeEventListener('hashchange', navigate);
    };
  }, []);

  function revealEntry(href: string) {
    const target = document.getElementById(href.slice(1));
    const container = list.current;
    if (!target || !container?.contains(target)) return;
    container.scrollTop += target.getBoundingClientRect().top - container.getBoundingClientRect().top - 4;
  }

  useEffect(() => {
    if (selection) {
      panel.current?.focus({ preventScroll: true });
      if (!wide) panel.current?.scrollIntoView({ block: 'nearest' });
    } else if (selection === undefined && hash) {
      revealEntry(hash);
    }
  }, [selection, hash, wide]);

  function chooseYear(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    // Native fragment scrolling would also move the page and focus the filing.
    event.preventDefault();
    trigger.current = event.currentTarget;
    event.currentTarget.focus({ preventScroll: true });
    window.history.replaceState(window.history.state, '', href);
    setHash(href);
    setSelection(undefined);
    if (href === hash && selection === undefined) revealEntry(href);
  }

  function closePreview() {
    setSelection(null);
    const control = trigger.current ?? list.current?.querySelector<HTMLButtonElement>('button[aria-expanded=true]');
    control?.focus({ preventScroll: wide });
  }

  function toggle(source: PreviewSource, button: HTMLButtonElement) {
    trigger.current = button;
    if (sameSource(selected, source)) closePreview();
    else setSelection(source);
  }

  const preview = year && (
    <div ref={panel} id={panelId} role="region" aria-label="PDF preview" className="profile-filing-preview" tabIndex={-1}>
      <div className="profile-preview-heading">
        <p aria-live="polite">{year} · PDF preview</p>
        <button type="button" className="arrow-link" onClick={closePreview}>Close preview</button>
      </div>
      {selected
        ? <PdfPreview src={selected.src} title={selected.title} />
        : <p className="archive-muted p-5">No PDF is available to preview for {year}.</p>}
    </div>
  );

  return <div className={split ? 'profile-reader profile-reader-split' : 'profile-reader'}>
    <div className="profile-history">
      {items.length > 0 && <nav className="profile-timeline" aria-label="Reporting timeline">
        <p className="profile-timeline-label">Reporting timeline</p>
        <ol>
          {items.map(item => <li key={item.href}>
            <a aria-current={activeYear === item.year ? 'true' : undefined} href={item.href} onClick={event => chooseYear(event, item.href)}>
              <span>{item.year}</span>
              {item.count > 1 && <span className="profile-timeline-count">{item.count} entries</span>}
            </a>
          </li>)}
        </ol>
      </nav>}
      <div ref={list} className="profile-filings">
        <PreviewContext.Provider value={{ selected, panelId, inlinePanel: !wide && preview, toggle }}>
          {children}
        </PreviewContext.Provider>
      </div>
    </div>
    {wide && preview}
  </div>;
}

export function FilingPreview({ entryId, children }: {
  entryId: string;
  children: (previewButton: (source: PreviewSource) => ReactNode) => ReactNode;
}) {
  const context = useContext(PreviewContext)!;
  const previewButton = (source: PreviewSource) => {
    const active = sameSource(context.selected, source);
    const label = active ? 'Hide PDF preview' : source.label ?? 'Preview PDF';
    return <Button
      type="button"
      variant={active ? 'solid' : 'ghost'}
      aria-controls={active ? context.panelId : undefined}
      aria-expanded={active}
      aria-label={`${label} for ${source.title}`}
      onClick={event => context.toggle(source, event.currentTarget)}
    >{label}</Button>;
  };

  return <div className="profile-filing-details">
    {children(previewButton)}
    {context.selected?.entryId === entryId && context.inlinePanel}
  </div>;
}
