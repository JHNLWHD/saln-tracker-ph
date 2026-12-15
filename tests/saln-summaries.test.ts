import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import summaries from '../app/archive/saln-summaries.json';
import { LegacyPersonProfile } from '../app/components/LegacyRecords';
import Resources from '../app/routes/resources';
import baseline from './fixtures/legacy-public-2026-10-18.json';

test('Each hosted summary has a unique source and matches its recorded digest', async () => {
  const html = renderToStaticMarkup(createElement(StaticRouter, { location: '/resources' }, createElement(Resources)));
  const entries = await readdir('public/saln/summaries', { recursive: true, withFileTypes: true });
  const paths = entries.filter(entry => !entry.isDirectory()).map(entry =>
    entry.parentPath.slice('public'.length) + '/' + entry.name);
  assert.deepEqual(paths.sort(), summaries.map(item => item.path).sort());
  const sources = new Set<string>();
  for (const { source, aliases, path, sha256 } of summaries) {
    assert.ok(!html.includes(path));
    for (const url of [source, ...aliases]) {
      assert.ok(!sources.has(url), url);
      sources.add(url);
    }
    const pdf = await readFile('public' + path);
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
    assert.equal(createHash('sha256').update(pdf).digest('hex'), sha256, path);
  }
});

test('a summary requires the exact citation and year and keeps the original links', () => {
  const profile = structuredClone(baseline.profiles[0]);
  const record = profile.saln_records[0];
  profile.saln_records.splice(1);
  const render = (source: string, year: number) => {
    record.source_url = source;
    record.year = year;
    return renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile })));
  };
  assert.doesNotMatch(render('/saln/summaries/senate/2018.pdf', 2017), /Preview PDF/);
  for (const edition of summaries.filter(item => item.year === 2017)) {
    assert.ok(render(edition.source, 2017).includes('Open House summary · ' + edition.label));
  }
  const citation = 'https://web.archive.org/web/2024/https://legacy.senate.gov.ph/Summary%202018%20SALN.pdf';
  const html = render(citation + ' https://example.org/news', 2018);
  assert.ok(html.includes(`href="${citation}"`));
  assert.ok(html.includes('href="https://example.org/news"'));
  assert.match(html, /Preview Senate summary/);
  assert.ok(html.includes('href="/saln/summaries/senate/2018.pdf"'));
  assert.doesNotMatch(render(citation, 2017), /saln\/summaries\//);
  assert.doesNotMatch(render('https://example.org/?url=' + citation, 2018), /saln\/summaries\//);
});
