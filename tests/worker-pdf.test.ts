import assert from 'node:assert/strict';
import test from 'node:test';
import { servePdf, type Assets } from '../workers/pdf';

// Node's Response honors Content-Length. workerd needs FixedLengthStream.
Object.assign(globalThis, { FixedLengthStream: class extends TransformStream {
  constructor() { super(); }
} });

const pdf = { size: 8, digest: 'abc', chunks: [{ path: '/first', size: 4 }, { path: '/last', size: 4 }] };
const request = (headers = {}, method = 'GET') => new Request('https://example.org/saln/test.pdf', { headers, method });
const assets: Assets = {
  async fetch(input, init) {
    const range = new Headers(init?.headers).get('Range')!;
    const [, from, to] = /^bytes=(\d+)-(\d+)$/.exec(range)!;
    // Exercise both a server honoring Range and one sending a whole asset.
    if (String(input).endsWith('/first')) return new Response('1234');
    return new Response('5678'.slice(Number(from), Number(to) + 1), { status: 206 });
  },
};

test('a PDF can be read in full, across a part boundary or from the end', async () => {
  const full = await servePdf(request(), assets, pdf);
  assert.equal(full.status, 200);
  assert.equal(full.headers.get('Content-Type'), 'application/pdf');
  assert.equal(full.headers.get('ETag'), '"abc"');
  assert.equal(await full.text(), '12345678');
  for (const [Range, expected, contentRange] of [
    ['bytes=2-5', '3456', 'bytes 2-5/8'],
    ['bytes=-2', '78', 'bytes 6-7/8'],
    ['bytes=3-', '45678', 'bytes 3-7/8'],
    ['bytes=1-2', '23', 'bytes 1-2/8'],
  ]) {
    const response = await servePdf(request({ Range }), assets, pdf);
    assert.equal(response.status, 206);
    assert.equal(response.headers.get('Content-Range'), contentRange);
    assert.equal(response.headers.get('Content-Length'), String(expected.length));
    assert.equal(await response.text(), expected);
  }
});

test('PDF validators, HEAD and invalid ranges avoid loading any parts', async () => {
  const noFetch = { async fetch() { throw new Error('Unexpected fetch'); } };
  const head = await servePdf(request({}, 'HEAD'), noFetch, pdf);
  assert.equal(head.body, null);
  assert.equal(head.headers.get('Content-Length'), '8');
  assert.equal((await servePdf(request({ 'If-None-Match': '"abc"' }), noFetch, pdf)).status, 304);
  const invalid = await servePdf(request({ Range: 'bytes=8-' }), noFetch, pdf);
  assert.equal(invalid.status, 416);
  assert.equal(invalid.headers.get('Content-Range'), 'bytes */8');
  const stale = await servePdf(request({ Range: 'bytes=-2', 'If-Range': '"old"' }), assets, pdf);
  assert.equal(stale.status, 200);
  assert.equal(await stale.text(), '12345678');
  const missing = await servePdf(request(), { async fetch() { return new Response(null, { status: 404 }); } }, pdf);
  assert.equal(missing.status, 503);
});
