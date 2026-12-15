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

const mixed = summaries.find(item => item.year === null)!;
const mixedAlias = mixed.aliases[0];
const label = '2018–2019 (mixed reporting dates)';

function renderRecords(...entries: [source: string, year: number][]) {
  const profile = structuredClone(baseline.profiles[0]);
  profile.saln_records = entries.map(([source, year], index) => ({ ...structuredClone(baseline.profiles[0].saln_records[0]), source_url: source, year, date_filed: `entry ${index}` })) as typeof profile.saln_records;
  return renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(LegacyPersonProfile, { profile })));
}
const entries = (html: string) => html.split('<section id="legacy-entry-').slice(1);

test('the mixed-date Senate table is listed for exactly its two reporting years', () => {
  assert.deepEqual(summaries.filter(item => item.year === null).map(item => item.years), [[2018, 2019]]);
  assert.ok(summaries.every(item => item.year === null || Number.isInteger(item.year)));
});

test('the mixed-date Senate table matches its cited URL and alias in 2018 and 2019 with the entry year', () => {
  for (const year of [2018, 2019]) {
    for (const source of [mixed.source, mixedAlias]) {
      const html = renderRecords([source, year]);
      assert.ok(html.includes(`href="${mixed.path}"`), `${source} ${year}`);
      assert.ok(html.includes(`>Open Senate summary · ${label} (PDF)<`));
      assert.ok(html.includes(`Preview Senate summary · ${label} for ${label} Senate SALN summary`));
      assert.ok(html.includes(`href="${source}"`));
      assert.doesNotMatch(html, /null/);
    }
  }
});

test('the mixed-date Senate table is not shown for other years or without its citation', () => {
  for (const year of [2017, 2020]) assert.doesNotMatch(renderRecords([mixed.source, year]), /saln\/summaries\//);
  for (const source of ['https://example.org/TABLESALNPOST.pdf', mixed.source.replace('/web/2020', '/web/2021'), mixed.source + '?x=1']) {
    assert.doesNotMatch(renderRecords([source, 2019]), /saln\/summaries\//);
  }
  assert.doesNotMatch(renderRecords(['', 2019]), /saln\/summaries\//);
  // Other catalog entries keep strict year matching.
  const senate2019 = summaries.find(item => item.year === 2019)!;
  assert.doesNotMatch(renderRecords([senate2019.source, 2018]), /saln\/summaries\//);
});

test('separate 2019 entries keep their own summary, and a December 2019 citation is not the mixed table', () => {
  const senate2019 = summaries.find(item => item.year === 2019)!;
  const [first, second, third] = entries(renderRecords([mixed.source, 2019], [senate2019.source, 2019], ['https://example.org/news', 2019]));
  assert.ok(first.includes(`href="${mixed.path}"`) && !first.includes(senate2019.path));
  assert.ok(second.includes(`href="${senate2019.path}"`) && !second.includes(mixed.path));
  assert.doesNotMatch(third, /saln\/summaries\//);
  // Both original citations stay on the entry that cites both.
  const both = renderRecords([`${senate2019.source} ${mixed.source}`, 2019]);
  assert.ok(both.includes(`href="${senate2019.path}"`) && both.includes(`href="${mixed.path}"`));
  assert.ok(both.includes(`href="${senate2019.source}"`) && both.includes(`href="${mixed.source}"`));
});
