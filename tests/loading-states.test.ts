import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import { createElement as h, type ComponentType } from 'react';
import { renderToPipeableStream, renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter, StaticRouterProvider, createStaticHandler, createStaticRouter } from 'react-router';
import baseline from './fixtures/legacy-public-2026-10-18.json';
import Home, { loader as home } from '../app/routes/home';
import People, { loader as people } from '../app/routes/people';
import { deferred as bounded, PendingPageContext, pendingPageKind, readDeadline, type PendingPageKind } from '../app/components/PendingPage';
import { handleDataRequest, streamTimeout } from '../app/entry.server';
import { Header } from '../app/components/layout/Header';
import { closeArchive } from '../app/archive/archive.server';
import { routeArgs } from './route-args';

const args = (path: string, headers?: HeadersInit) => routeArgs({ request: new Request(`http://localhost${path}`, { headers }), params: {}, context: {} }, path.split('?')[0]);
const document = { 'Sec-Fetch-Dest': 'document' };

/** Streams a route as the server does, keeping what was sent before the records arrived apart from the rest. */
async function streamed(Component: ComponentType<never>, path: string, loaderData: unknown, arrive: () => void) {
  const routes = [{ path: path.split('?')[0], loader: () => loaderData as object, Component: function Route() { return h(Component, { loaderData } as never); } }];
  const context = await createStaticHandler(routes).query(new Request(`http://localhost${path}`));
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

function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

async function withPreviewCopy(check: () => Promise<void>) {
  const settings = { ARCHIVE_ENVIRONMENT: 'preview', ARCHIVE_ADAPTER: 'local' };
  const saved = Object.fromEntries(Object.keys(settings).map(key => [key, process.env[key]]));
  Object.assign(process.env, settings);
  try { await check(); }
  finally { for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } }
}

test('an unsearched Home sends the header and placeholders before its records, then the exact amounts', async () => {
  await withPreviewCopy(async () => {
    const loaded = await home(args('/', document));
    assert.ok('pending' in loaded, 'the loader must not wait for the records');
    const records = await loaded.pending;
    const gate = deferred<typeof records>();
    const { early, late } = await streamed(Home as never, '/', { pending: gate.promise }, () => gate.resolve(records));
    assert.match(early, /<header/);
    assert.equal(early.split('id="main-content"').length, 2, 'one skip target while loading');
    // Without scripts React's segment is never moved, so it must be a whole page body: main, then footer.
    assert.match(late, /^<div hidden id="S:0"><main>.*<\/main><footer/s);
    assert.doesNotMatch(late, /id="main-content"|Loading officials/);
    // The same rules hide the placeholders, with their loading announcement and footer, and reveal that segment.
    assert.match(early, /<div class="stream-fallback"><main><p [^>]*role="status"/);
    assert.ok(early.includes('<noscript><style>.stream-fallback{display:none}div[hidden][id^=S\\:]{display:block!important}</style></noscript>'), 'CSS must reach the browser unescaped');
    assert.match(early, /role="status"[^>]*>Loading officials/);
    assert.match(early, /aria-hidden="true"/);
    assert.doesNotMatch(early.replace(/<[^>]*>/g, ''), /₱|\d/, 'placeholders never show amounts or counts');
    assert.ok(late.includes(baseline.profiles[0].name));
    assert.match(late, /₱[\d,]+\.\d\d/);
  });
});

test('a read that fails after the page started offers a retry and shows no records', async () => {
  const gate = deferred<never>();
  gate.promise.catch(() => {});
  const { early, late } = await streamed(Home as never, '/', { pending: gate.promise }, () => gate.reject(new Error('database unavailable')));
  assert.match(early, /Loading officials/);
  assert.match(late, /^<div hidden id="S:0"><main>.*The records could not be loaded.*<\/main><footer/s);
  assert.match(late, /<a [^>]*href="">Try again<\/a>/);
  assert.doesNotMatch(early + late, /₱|database unavailable/);
});

test('only a full page load streams: a client navigation, prefetch or fetch gets the complete records or a real failure', async () => {
  await withPreviewCopy(async () => {
    for (const headers of [undefined, { 'Sec-Fetch-Dest': 'empty' }]) {
      const loaded = await home(args('/', headers));
      assert.equal(loaded.pending, undefined);
      assert.equal(loaded.legacy?.profiles.length, baseline.profiles.length);
      const directory = await people(args('/people?view=reviewed', headers));
      assert.equal(directory.pending, undefined);
      assert.equal(directory.directory?.total, 0);
    }
    assert.ok('pending' in await people(args('/people?view=reviewed', document)));
    assert.ok('pending' in await home(args('/', document)));
    assert.equal((await home(args('/?q=x', document))).pending, undefined, 'a search never streams');
  });
  const saved = { ...process.env };
  Object.assign(process.env, { ARCHIVE_ADAPTER: 'turso', TURSO_DATABASE_URL: 'file:/nonexistent-dir/none.db' }); delete process.env.ARCHIVE_ENVIRONMENT;
  try {
    await assert.rejects(home(args('/')), /Unable to open connection to local database/);
    await assert.rejects(people(args('/people?view=reviewed')), /Unable to open connection to local database/);
  } finally {
    await closeArchive(); for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key]; Object.assign(process.env, saved); }
});

test('data responses are kept for five minutes by the browser only when they succeeded, and never when they must stay fresh', () => {
  const policy = (status: number, method = 'GET', headers?: HeadersInit) => handleDataRequest(new Response(null, { status, headers }), { request: new Request('http://localhost/x.data', { method }) } as never) as Response;
  assert.equal(policy(200).headers.get('Cache-Control'), 'private, max-age=300');
  for (const status of [202, 301, 404, 500]) assert.equal(policy(status).headers.get('Cache-Control'), 'no-store', String(status));
  assert.equal(policy(200, 'POST').headers.get('Cache-Control'), 'no-store');
  assert.equal(policy(200, 'GET', { 'Cache-Control': 'no-store' }).headers.get('Cache-Control'), 'no-store');
  assert.equal(policy(200, 'GET', { 'Cache-Control': 'private, max-age=15' }).headers.get('Cache-Control'), 'private, max-age=15');
});

test('the reviewed directory reports bad filters before streaming, then sends its results after the placeholders', async () => {
  await withPreviewCopy(async () => {
    await assert.rejects(people(args('/people?view=reviewed&amount=1')), error => error instanceof Response && error.status === 400);
    const loaded = await people(args('/people?view=reviewed', document));
    assert.ok('pending' in loaded, 'the loader must not wait for the results');
    const results = await loaded.pending;
    const gate = deferred<typeof results>();
    const { early, late } = await streamed(People as never, '/people?view=reviewed', { filters: loaded.filters, pending: gate.promise }, () => gate.resolve(results));
    assert.match(early, /role="status"[^>]*>Loading directory/);
    assert.doesNotMatch(early, /No matching People|matching People/);
    assert.match(late, /No matching People/);
  });
});

test('each destination in both views gets its own placeholders under one header, with no text or amounts', () => {
  const destinations: [string, PendingPageKind | null][] = [
    ['/', 'home'], ['/?q=senator', 'home'], ['/?view=reviewed', 'reviewed-home'], ['/people?view=reviewed', 'directory'],
    ['/people/?view=reviewed', 'directory'], ['/People?view=reviewed', 'directory'],
    ['/Official/example/', 'profile'], ['/official/example/extra', null],
    ['/official/a-person', 'profile'], ['/official/a-person?view=reviewed', 'reviewed-profile'], ['/about', null], ['/documents/abc', null],
  ];
  const header = (kind: PendingPageKind | null) => renderToStaticMarkup(h(StaticRouter, { location: '/' }, h(PendingPageContext.Provider, { value: kind }, h(Header))));
  const idle = header(null);
  const layouts = new Set<string>();
  for (const [path, kind] of destinations) {
    const url = new URL(path, 'http://localhost');
    assert.equal(pendingPageKind({ pathname: url.pathname, search: url.search }), kind, path);
    if (!kind) continue;
    const html = header(kind);
    assert.ok(html.startsWith(idle), 'the header and skip link stay as they were');
    const layer = html.slice(idle.length);
    assert.match(layer, /aria-hidden="true"/);
    assert.equal(layer.replace(/<[^>]*>/g, ''), '', path);
    assert.doesNotMatch(layer, /id="main-content"|<a |<input|<button|<h1/);
    layouts.add(layer);
  }
  assert.equal(layouts.size, 5);
});

test('a read slower than five seconds still finishes, and one past the shared deadline fails before serialization gives up', async context => {
  assert.ok(readDeadline < streamTimeout, 'the page and its serialized data must see the same outcome');
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const slow = bounded(new Promise(resolve => setTimeout(() => resolve('records'), 5_400)));
  context.mock.timers.tick(5_400);
  assert.equal(await slow, 'records');
  const stuck = bounded(new Promise(() => {}));
  context.mock.timers.tick(readDeadline);
  await assert.rejects(stuck, /too long/);
});
