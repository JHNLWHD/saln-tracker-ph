import { data } from 'react-router';

/** A full page load, as opposed to a client navigation or prefetch. */
export const directVisit = (request: Request) => request.headers.get('Sec-Fetch-Dest') === 'document';

/**
 * The browser keeps page data for 5 minutes so Back is instant. The HTML is not kept,
 * because it names asset files that a deploy replaces.
 */
export const keep = <T>(request: Request, page: T) =>
  data(page, { headers: { 'Cache-Control': directVisit(request) ? 'no-cache' : 'private, max-age=300' } });

/** A promise that rejects before the page renders it would otherwise crash Node. */
export function stream<T>(page: Promise<T>) {
  page.catch(() => {});
  return page;
}

// Thrown exceptions can have no error headers. Only a successful loader opts in.
export function headers({ loaderHeaders, errorHeaders }: { loaderHeaders: Headers; errorHeaders?: Headers }) {
  return { 'Cache-Control': errorHeaders ? 'no-store' : loaderHeaders.get('Cache-Control') ?? 'no-store' };
}
