import { createContext, Suspense, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Await, matchPath, PrefetchPageLinks, useLocation, useNavigation } from 'react-router';
import { Footer } from './layout/Footer';
import { PageMasthead } from './layout/PageMasthead';

export type PendingPageKind = 'home' | 'reviewed-home' | 'directory' | 'profile' | 'reviewed-profile';

export const pendingLabels: Record<PendingPageKind, string> = {
  home: 'Loading officials…', 'reviewed-home': 'Loading officials…', directory: 'Loading directory…',
  profile: 'Loading profile…', 'reviewed-profile': 'Loading profile…',
};

export function pendingPageKind({ pathname, search }: { pathname: string; search: string }): PendingPageKind | null {
  const reviewed = new URLSearchParams(search).get('view') === 'reviewed';
  if (pathname === '/') return reviewed ? 'reviewed-home' : 'home';
  if (matchPath('/people', pathname)) return 'directory';
  if (matchPath('/official/:slug', pathname)) return reviewed ? 'reviewed-profile' : 'profile';
  return null;
}

/** The destination of a client navigation that has been waiting long enough to need placeholders. */
function usePendingPage() {
  const { location } = useNavigation();
  const waiting = Boolean(location);
  const [slow, setSlow] = useState(false);
  // Keyed on waiting alone: a replaced navigation keeps the time the reader has already waited.
  useEffect(() => {
    if (!waiting) return setSlow(false);
    const timer = setTimeout(() => setSlow(true), 150);
    return () => clearTimeout(timer);
  }, [waiting]);
  return slow && location ? pendingPageKind(location) : null;
}

export const PendingPageContext = createContext<PendingPageKind | null>(null);

/** Wraps every page, error pages included: announces a slow navigation and keeps focus usable through it. */
export function PendingNavigation({ children }: { children: ReactNode }) {
  const page = usePendingPage();
  const { pathname, search } = useLocation();
  const here = pathname + search;
  const [visit, setVisit] = useState<{ here: string; previous?: string }>({ here });
  if (visit.here !== here) setVisit({ here, previous: visit.here });
  const idle = useNavigation().state === 'idle';
  const covered = useRef(false);
  useEffect(() => {
    const main = document.getElementById('main-content'), focused = document.activeElement as HTMLElement | null;
    if (page) {
      // The old page's content is hidden now, so focus must not stay on something inside it.
      covered.current = true;
      if (main !== focused && main?.contains(focused)) main?.focus({ preventScroll: true });
    } else if (covered.current && idle) {
      // The destination may have replaced the element that had focus. Start it at its main content.
      covered.current = false;
      if (focused === document.body) main?.focus({ preventScroll: true });
    }
  }, [page, idle]);
  return <PendingPageContext.Provider value={page}>
    {children}
    {/* Back then finds the page just left in the browser's cache, even when it was first opened directly. */}
    {visit.previous && <PrefetchPageLinks page={visit.previous} />}
    {/* Always present, so screen readers hear the text when it is added. */}
    <p className="sr-only" role="status">{page ? pendingLabels[page] : ''}</p>
  </PendingPageContext.Provider>;
}

/** Drawn by the Header, which every page has, over the old page's content. */
export function PendingLayer() {
  const page = useContext(PendingPageContext);
  return page && <div className="pending-layer"><div><PageSkeleton page={page} /></div></div>;
}

// Full class names: Tailwind cannot see built ones.
const Bar = ({ className }: { className: string }) => <span className={`skeleton ${className}`} />;
const Totals = () => <div className="grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-[1.3fr_1fr_1fr]">{[1, 2, 3].map(key => <div key={key} className="space-y-2"><Bar className="h-3 w-28" /><Bar className="h-6 w-40 max-w-full" /></div>)}</div>;
const Rows = () => <div className="border-t border-ed-ink">{[1, 2, 3, 4].map(key => <div key={key} className="official-row">
  <div className="space-y-2"><Bar className="h-5 w-56 max-w-full" /><Bar className="h-4 w-40" /></div><Totals /><Bar className="h-11 w-32" />
</div>)}</div>;

/** Decorative blocks in the destination's layout. No text, so nothing can be mistaken for a record. */
export function PageSkeleton({ page }: { page: PendingPageKind }) {
  const hero = page === 'home' || page === 'reviewed-home';
  return <div aria-hidden="true">
    <PageMasthead variant={hero ? 'hero' : 'light'} titleAs="p" title={<Bar className="h-9 w-4/5 max-w-xl md:h-14" />}
      before={page === 'profile' && <Bar className="my-3 h-4 w-24" />}>
      <Bar className="h-5 w-full max-w-lg" />
      {page === 'home' && <div className="mt-6 flex max-w-2xl flex-wrap items-end gap-3"><Bar className="h-11 w-full sm:w-auto sm:flex-1" /><Bar className="h-11 w-24" /></div>}
      {page === 'reviewed-home' && <div className="mt-6 flex flex-wrap gap-6"><Bar className="h-5 w-44" /><Bar className="h-5 w-36" /></div>}
      {page === 'profile' && <div className="page-masthead-facts">{[1, 2, 3, 4].map(key => <div key={key} className="space-y-2"><Bar className="h-3 w-20" /><Bar className="h-4 w-24" /></div>)}</div>}
    </PageMasthead>
    <div className="archive-container space-y-6 py-8 md:py-10">
      {hero && <><Bar className="h-6 w-56" /><Rows /></>}
      {page === 'directory' && <><Bar className="h-11 w-full" /><Bar className="h-12 w-full" /><Bar className="h-5 w-40" /><Rows /></>}
      {page === 'profile' && [1, 2].map(key => <div key={key} className="entry-row"><div className="space-y-2"><Bar className="h-6 w-40" /><Bar className="h-4 w-48 max-w-full" /></div><Totals /></div>)}
      {page === 'reviewed-profile' && <><div className="archive-card space-y-4"><Bar className="h-5 w-48" /><Totals /></div><Bar className="h-6 w-36" /><div className="space-y-3 border-b border-ed-rule pb-6"><Bar className="h-5 w-64 max-w-full" /><Totals /></div></>}
    </div>
  </div>;
}

function LoadError() {
  return <>
    <PageMasthead title="The page could not load" />
    <div className="archive-container space-y-3 py-8 md:py-10" role="alert">
      <p>The records could not be loaded.</p>
      <a className="inline-flex min-h-11 items-center text-ed-navy underline" href="">Try again</a>
    </div>
  </>;
}

/** Loader data: the records themselves, or a promise of them beside whatever the page needs before they arrive. */
export type Streamable<Records, Shell = object> = (Records & { pending?: undefined }) | (Shell & { pending: Promise<Records> });

/** How long a streamed read may take. The server entry keeps serializing a little longer. */
export const readDeadline = 8_000;

/**
 * Only a full page load streams. A client navigation waits for the whole read instead, so it stays pending behind
 * the placeholders, fails with a real status, and leaves the browser a complete response to keep.
 */
export const streams = (request: Request) => request.headers.get('Sec-Fetch-Dest') === 'document';

/**
 * A loader promise to stream. The page and its serialized data share this one deadline, so both show the same outcome.
 * The catch only keeps an early failure from crashing the server.
 */
export function deferred<T>(records: Promise<T>) {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('The records took too long to read')), readDeadline); });
  const bounded = Promise.race([records, late]).finally(() => clearTimeout(timer));
  bounded.catch(() => {});
  return bounded;
}

// Without scripts nothing moves React's finished segment into place: drop the placeholders and show it instead.
// No quotes or `>`: React would escape them, and the browser does not decode entities inside <style>.
const noScriptStyle = '.stream-fallback{display:none}div[hidden][id^=S\\:]{display:block!important}';

/**
 * The main content and footer of a page whose records the server may still be reading.
 * Both stream together, so the segment reads correctly where it is; the skip target stays outside it.
 */
export function Streamed<T>({ resolve, children }: { resolve: Promise<T>; children: (records: T) => ReactNode }) {
  const page = pendingPageKind(useLocation())!;
  const body = (content: ReactNode) => <><main>{content}</main><Footer /></>;
  return <div id="main-content" tabIndex={-1}>
    <Suspense fallback={<div className="stream-fallback">
      {body(<><p className="sr-only" role="status">{pendingLabels[page]}</p><PageSkeleton page={page} /></>)}
      <noscript><style>{noScriptStyle}</style></noscript>
    </div>}>
      <Await resolve={resolve} errorElement={body(<LoadError />)}>{records => body(children(records))}</Await>
    </Suspense>
  </div>;
}
