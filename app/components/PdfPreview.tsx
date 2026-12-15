import summaries from '../archive/saln-summaries.json';
import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

const previewPath = /^(?:\/documents\/[a-f0-9]{64}|\/saln\/.+\.pdf)$/i;

export function PdfPreview({ src, title }: { src: string; title: string }) {
  return <PdfDocument key={src} src={src} title={title} />;
}

function PdfDocument({ src, title }: { src: string; title: string }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [page, setPage] = useState(1);
  const [rendered, setRendered] = useState<{ page: number; failed: boolean }>();
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let active = true;
    let task: PDFDocumentLoadingTask | undefined;

    async function load() {
      const url = new URL(src, window.location.origin);
      if (url.origin !== window.location.origin || !(previewPath.test(url.pathname) || summaries.some(summary => summary.path === url.pathname))) {
        setLoadFailed(true);
        return;
      }

      const [pdfjs, worker] = await Promise.all([
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
      ]);
      if (!active) return;

      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      task = pdfjs.getDocument({ url: url.href, isEvalSupported: false, enableXfa: false, disableStream: true, disableAutoFetch: true });
      const document = await task.promise;
      if (active) setPdf(document);
    }

    void load().catch(() => {
      if (active) setLoadFailed(true);
    });
    return () => {
      active = false;
      void task?.destroy().catch(() => {});
    };
  }, [src]);

  useEffect(() => {
    const surface = canvas.current;
    if (!pdf || !surface) return;

    let active = true;
    let task: RenderTask | undefined;

    async function renderPage(document: PDFDocumentProxy, element: HTMLCanvasElement) {
      const pdfPage = await document.getPage(page);
      if (!active) return;

      const original = pdfPage.getViewport({ scale: 1 });
      const viewport = pdfPage.getViewport({ scale: Math.min(1200 / original.width, 1800 / original.height) });
      element.width = Math.ceil(viewport.width);
      element.height = Math.ceil(viewport.height);
      task = pdfPage.render({ canvas: element, viewport });
      await task.promise;
      if (active) setRendered({ page, failed: false });
    }

    void renderPage(pdf, surface).catch(() => {
      if (active) setRendered({ page, failed: true });
    });
    return () => {
      active = false;
      task?.cancel();
    };
  }, [pdf, page]);

  const current = rendered?.page === page ? rendered : undefined;

  function changePage(next: number) {
    setRendered(undefined);
    setPage(next);
  }

  return (
    <div className="pdf-preview" role="group" aria-label={`${title} preview`}>
      {pdf && (
        <div className="pdf-preview-controls flex flex-wrap items-center justify-between gap-2 border-b border-ed-rule px-3 py-2">
          <button type="button" className="archive-button archive-button-ghost px-3" disabled={page === 1} onClick={() => changePage(page - 1)}>Previous</button>
          <p aria-live="polite" className="text-sm tabular-nums">Page {page} of {pdf.numPages}</p>
          <button type="button" className="archive-button archive-button-ghost px-3" disabled={page === pdf.numPages} onClick={() => changePage(page + 1)}>Next</button>
        </div>
      )}
      <div key={page} className="pdf-preview-page" tabIndex={0}>
        {(loadFailed || current?.failed) ? (
          <p role="alert" className="p-3">The PDF preview is unavailable. Use the source link to open the file.</p>
        ) : !current && (
          <p role="status" className="p-3">{pdf ? 'Rendering page…' : 'Loading PDF…'}</p>
        )}
        {pdf && <canvas ref={canvas} hidden={!current || current.failed} className="mx-auto h-auto max-w-full border border-ed-rule" role="img" aria-label={`Page ${page} of ${title}`} />}
      </div>
    </div>
  );
}
