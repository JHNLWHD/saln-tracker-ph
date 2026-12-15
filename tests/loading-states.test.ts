import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import { createElement as h, type ComponentType } from 'react';
import { renderToPipeableStream } from 'react-dom/server';
import { StaticRouterProvider, createStaticHandler, createStaticRouter } from 'react-router';
import baseline from './fixtures/legacy-public-2026-10-18.json';
import Home, { headers, loader as home } from '../app/routes/home';
import { headers as peopleHeaders, loader as people } from '../app/routes/people';
import { headers as officialHeaders, loader as official } from '../app/routes/official.$slug';
import { keep } from '../app/page-data';
import { routeArgs } from './route-args';

const args = (path: string, headers?: HeadersInit) => routeArgs({ request: new Request(`http://localhost${path}`, { headers }), params: {}, context: {} }, path.split('?')[0]);
const document = { 'Sec-Fetch-Dest': 'document' };
const preview = { ARCHIVE_ENVIRONMENT: 'preview', ARCHIVE_ADAPTER: 'local' };

/** Streams a route as the server does, keeping what was sent before the records arrived apart from the rest. */
async function streamed(Component: ComponentType<never>, loaderData: unknown, arrive: () => void) {
  const routes = [{ path: '/', loader: () => ({}), Component: () => h(Component, { loaderData } as never) }];
  const context = await createStaticHandler(routes).query(new Request('http://localhost/'));
  assert.ok(!(context instanceof Response));
  const body = new PassThrough();
  let html = '';
  body.on('data', chunk => { html += chunk; });
  const done = new Promise(resolve => body.on('end', resolve));
  await new Promise<void>((resolve, reject) => {
    const { pipe } = renderToPipeableStream(h(StaticRouterProvider, { router: createStaticRouter(routes, context), context, hydrate: false }), {
      onShellReady() { pipe(body); resolve(); },
      onShellError: reject,
      onError() {},
    });
  });
  await new Promise(resolve => setImmediate(resolve));
  const early = html;
  arrive();
  await done;
  return { early, late: html.slice(early.length) };
}

test('a direct visit to Home sends the header and a skeleton before its records, then the exact amounts', async () => {
  Object.assign(process.env, preview);
  const { records } = (await home(args('/', document))).data;
  assert.ok(records instanceof Promise, 'the loader must not wait for the records');
  const { early, late } = await streamed(Home as never, { query: '', records: new Promise(resolve => setImmediate(() => resolve(records))) }, () => {});
  assert.match(early, /<header/);
  assert.match(early, /<main id="main-content"[^>]*class="stream-fallback"/);
  assert.doesNotMatch(early.replace(/<[^>]*>/g, ''), /₱|\d/, 'the skeleton never shows amounts or counts');
  assert.ok(early.includes('<noscript><style>.stream-fallback{display:none}div[hidden][id^=S\\:]{display:block!important}</style></noscript>'), 'CSS must reach the browser unescaped');
  // Without scripts React's segment is never moved, so it must hold the whole page body.
  assert.match(late, /^<div hidden id="S:0"><main id="main-content".*<\/main><footer/s);
  const [{ saln_records: [{ net_worth }] }] = baseline.profiles;
  assert.ok(late.includes(baseline.profiles[0].name));
  assert.ok(late.includes((net_worth as number).toLocaleString('en-US', { minimumFractionDigits: 2 })), 'the exact baseline amount');
});

test('a read that fails after the page started offers a retry and shows no error details', async () => {
  const failing = Promise.reject(new Error('database unavailable'));
  failing.catch(() => {});
  const { early, late } = await streamed(Home as never, { query: '', records: failing }, () => {});
  assert.match(early, /Loading records/);
  assert.match(late, /^<div hidden id="S:0"><main id="main-content".*The records could not be loaded.*<\/main><footer/s);
  assert.match(late, /<a [^>]*href="">Try again<\/a>/);
  assert.doesNotMatch(early + late, /₱|database unavailable/);
});

test('only direct visits to Home and the directory stream', async () => {
  Object.assign(process.env, preview);
  for (const request of [['/'], ['/', { 'Sec-Fetch-Dest': 'empty' }], ['/?q=x', document], ['/?view=reviewed', document]] as [string, HeadersInit?][]) {
    const { records } = (await home(args(...request))).data;
    assert.ok(!(records instanceof Promise), request.join(' '));
  }
  const complete = (await home(args('/'))).data;
  assert.equal((complete.records as { legacy: { profiles: unknown[] } }).legacy.profiles.length, baseline.profiles.length + 1);
  assert.ok((await people(args('/people?view=reviewed', document))).data.directory instanceof Promise);
  for (const request of [['/people?view=reviewed'], ['/people?view=reviewed', { 'Sec-Fetch-Dest': 'empty' }]] as [string, HeadersInit?][]) {
    assert.equal(((await people(args(...request))).data.directory as { total: number }).total, 0, request.join(' '));
  }
});

test('page data is kept for five minutes, except on a direct visit, and errors are never stored', async () => {
  Object.assign(process.env, preview);
  const slug = baseline.profiles[0].id;
  for (const [loader, routeHeaders, path] of [[home, headers, '/'], [people, peopleHeaders, '/people?view=reviewed'], [official, officialHeaders, `/official/${slug}`]] as const) {
    for (const [request, expected] of [[undefined, 'private, max-age=300'], [document, 'no-cache']] as const) {
      const a = args(path, request);
      const result = await loader({ ...a, params: { slug } } as never) as { init?: { headers?: HeadersInit } };
      assert.equal(routeHeaders({ loaderHeaders: new Headers(result.init?.headers) })['Cache-Control'], expected, `${path} ${request ? 'document' : 'client'}`);
    }
  }
  const policy = (headers?: HeadersInit) => keep(new Request('http://localhost/', { headers }), {}).init?.headers as Record<string, string>;
  assert.equal(policy(document)['Cache-Control'], 'no-cache');
  for (const request of [undefined, { 'Sec-Fetch-Dest': 'empty' }]) assert.equal(policy(request)['Cache-Control'], 'private, max-age=300');
  const loaderHeaders = new Headers(policy());
  assert.equal(headers({ loaderHeaders, errorHeaders: undefined })['Cache-Control'], 'private, max-age=300');
  assert.equal(headers({ loaderHeaders, errorHeaders: new Headers() })['Cache-Control'], 'no-store');
  assert.equal(headers({ loaderHeaders: new Headers(), errorHeaders: undefined })['Cache-Control'], 'no-store');
});
