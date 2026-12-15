import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { PdfPreview } from './PdfPreview';
import { Button } from './ui/Button';

type PreviewSource = { src: string; title: string; label?: string };

export function FilingPreview({ children }: { children: (previewButton: (source: PreviewSource) => ReactNode) => ReactNode }) {
  const [selected, setSelected] = useState<PreviewSource | null>(null);
  const panelId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (selected) panel.current?.focus();
  }, [selected]);

  function closePreview() {
    setSelected(null);
    trigger.current?.focus();
  }

  const previewButton = (source: PreviewSource) => {
    const active = selected?.src === source.src;
    const label = active ? 'Hide PDF preview' : source.label ?? 'Preview PDF';
    return <Button
      type="button"
      variant="ghost"
      aria-controls={panelId}
      aria-expanded={active}
      aria-label={`${label} for ${source.title}`}
      onClick={event => {
        if (active) closePreview();
        else {
          trigger.current = event.currentTarget;
          setSelected(source);
        }
      }}
    >{label}</Button>;
  };

  return <div className={`profile-filing-layout${selected ? ' profile-filing-layout-open' : ''}`}>
    <div className="profile-filing-details">{children(previewButton)}</div>
    <div ref={panel} id={panelId} role="region" aria-label="PDF preview" className="profile-filing-preview" tabIndex={-1} hidden={!selected}>
      {selected && <>
        <div className="profile-preview-heading">
          <p>PDF preview</p>
          <button type="button" className="arrow-link" onClick={closePreview}>Close preview</button>
        </div>
        <PdfPreview key={selected.src} src={selected.src} title={selected.title} />
      </>}
    </div>
  </div>;
}
