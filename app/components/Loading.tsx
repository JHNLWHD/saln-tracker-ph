import { Suspense, useState, type ReactNode } from 'react';
import { Await, PrefetchPageLinks, useLocation, useNavigation } from 'react-router';
import { Footer } from './layout/Footer';
import { PageMasthead } from './layout/PageMasthead';

/** A thin bar while a navigation waits. Its 150 ms delay is in the CSS, so quick pages never show it. */
export function NavigationStatus() {
  const { pathname, search } = useLocation();
  const here = pathname + search;
  const [visit, setVisit] = useState<{ here: string; previous?: string }>({ here });
  if (visit.here !== here) setVisit({ here, previous: visit.here });
  return <>
    {/* Back then finds the page just left in the browser's cache. */}
    {visit.previous && <PrefetchPageLinks page={visit.previous} />}
    {/* Always present, so screen readers hear the text when it is added. */}
    <div role="status">
      {useNavigation().state !== 'idle' && <>
        <div className="loading-bar" />
        <span className="sr-only">Loading…</span>
      </>}
    </div>
  </>;
}

const Bar = ({ className }: { className: string }) => <span className={`skeleton ${className}`} />;

function Skeleton({ hero }: { hero?: boolean }) {
  return <div aria-hidden="true">
    <PageMasthead variant={hero ? 'hero' : 'light'} titleAs="p" title={<Bar className="h-9 w-4/5 max-w-xl md:h-14" />}>
      <Bar className="h-5 w-full max-w-lg" />
    </PageMasthead>
    <div className="archive-container py-8 md:py-10">
      <div className="official-grid">
        {[1, 2, 3, 4, 5].map(key => <div key={key} className="official-card">
          <div className="official-card-photo"><Bar className="mx-auto h-full w-24" /></div>
          <div className="official-card-content">
            <div className="official-card-heading space-y-2"><Bar className="h-4 w-36 max-w-full" /><Bar className="h-3 w-24 max-w-full" /></div>
            <div className="official-card-record space-y-2"><Bar className="h-3 w-12" /><Bar className="h-5 w-28 max-w-full" /><Bar className="h-8 w-full" /></div>
            <div className="official-card-footer min-h-10"><Bar className="h-3 w-20" /><Bar className="h-3 w-16" /></div>
          </div>
        </div>)}
      </div>
    </div>
  </div>;
}

// Without scripts nothing moves React's finished segment into place: drop the placeholders and show it instead.
// No quotes or `>`: React would escape them, and the browser does not decode entities inside <style>.
const noScriptStyle = '.stream-fallback{display:none}div[hidden][id^=S\\:]{display:block!important}';

/** The main content and footer of a page whose records may still be arriving. Plain values render at once. */
export function Streamed<T>({ records, hero, children }: {
  records: T | Promise<T>;
  hero?: boolean;
  children: (records: T) => ReactNode;
}) {
  return <Suspense fallback={
    <main id="main-content" tabIndex={-1} className="stream-fallback">
      <p className="sr-only" role="status">Loading records…</p>
      <Skeleton hero={hero} />
      <noscript><style>{noScriptStyle}</style></noscript>
    </main>
  }>
    <Await resolve={records} errorElement={<>
      <main id="main-content" tabIndex={-1}>
        <PageMasthead title="The page could not load" />
        <div className="archive-container space-y-3 py-8 md:py-10" role="alert">
          <p>The records could not be loaded.</p>
          <a className="inline-flex min-h-11 items-center text-ed-navy underline" href="">Try again</a>
        </div>
      </main>
      <Footer />
    </>}>
      {records => <><main id="main-content" tabIndex={-1}>{children(records)}</main><Footer /></>}
    </Await>
  </Suspense>;
}
