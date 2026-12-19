import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { verifyReleaseHttp, rehearseStageOne } from '../scripts/verify-release';
import { previewProfiles } from '../app/archive/preview-filings.server';
import saved from '../data/preview/legacy-public-2026-10-18.json';

const [, , base, revision] = process.argv;
assert.ok(base && revision, 'Usage: node --import tsx cloudflare/verify.ts <origin> <revision>');
if (new URL(base).protocol === 'https:') {
  for (const path of ['/', '/official/sara-zimmerman-duterte?view=reviewed', '/?q=Juan%20Cruz&year=2024', '/bettergov-logo-blue.png', '/saln/rodrigo-duterte/2019-rodrigo-duterte.pdf']) {
    const target = new URL(path, base);
    const http = new URL(target);
    http.protocol = 'http:';
    const response = await fetch(http, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
    assert.equal(response.status, 308, path);
    assert.equal(response.headers.get('Location'), target.href, path);
  }
}
const { artifacts } = await rehearseStageOne();
console.log(await verifyReleaseHttp(base, revision, artifacts));

const profiles = previewProfiles(saved.profiles);
const pdfs = (await readdir('public/saln', { recursive: true })).filter(file => file.endsWith('.pdf'));
const get = (path: string, headers = {}) => fetch(new URL(path, base), { headers, redirect: 'error', signal: AbortSignal.timeout(60000) });
const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const home = await (await get('/')).text();
assert.match(home, /Showing saved records/);
for (const profile of profiles) {
  const path = '/official/' + encodeURIComponent(profile.id);
  assert.ok(home.includes(path), path);
  const response = await get(path);
  assert.equal(response.status, 200, path);
  assert.equal((await response.text()).match(/id="legacy-entry-\d+"/g)?.length ?? 0, profile.saln_records.length, path);
}
console.log('Verified profiles', profiles.length);
for (const file of pdfs) {
  const path = '/saln/' + file;
  const bytes = await readFile('public' + path);
  const response = await get(path);
  assert.equal(response.status, 200, path);
  assert.equal(digest(new Uint8Array(await response.arrayBuffer())), digest(bytes), path);
  if (bytes.length > 25 * 1024 * 1024) {
    const etag = '"' + digest(bytes) + '"';
    assert.equal(response.headers.get('ETag'), etag, path);
    const head = await fetch(new URL(path, base), { method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(15000) });
    assert.equal(head.status, 200, path);
    assert.equal(head.headers.get('Content-Length'), String(bytes.length), path);
    assert.equal((await get(path, { 'If-None-Match': etag })).status, 304, path);
    assert.equal((await get(path, { Range: 'bytes=' + bytes.length + '-' })).status, 416, path);
    const boundary = 16 * 1024 * 1024;
    for (const [range, start, end] of [['-128', bytes.length - 128, bytes.length], [`${boundary-32}-${boundary+31}`, boundary-32, boundary+32]] as const) {
      const partial = await get(path, { Range: 'bytes=' + range });
      assert.equal(partial.status, 206);
      assert.equal(partial.headers.get('Content-Range'), `bytes ${start}-${end-1}/${bytes.length}`);
      assert.equal(digest(new Uint8Array(await partial.arrayBuffer())), digest(bytes.subarray(start, end)));
    }
  }
}
console.log('Verified PDFs', pdfs.length);
