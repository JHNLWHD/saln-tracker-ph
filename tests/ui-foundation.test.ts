import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import tailwindConfig from '../tailwind.config';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { Header } from '../app/components/layout/Header';
import About from '../app/routes/about';
import { Footer } from '../app/components/layout/Footer';
import { ArchiveTable, EvidenceRow, EmptyState, TextField } from '../app/components/ui/Archive';
import { Button } from '../app/components/ui/Button';
import { CollapsibleSection } from '../app/components/ui/CollapsibleSection';
import { Hashtags } from '../app/components/ui/Hashtags';
import { colors } from '../app/design/tokens';

const render = (element: ReturnType<typeof h>) => renderToStaticMarkup(element);

/** The declarations the built application CSS gives an element's own classes. */
async function builtStyles(html: string) {
  const stylesheet = new URL('../app/app.css', import.meta.url);
  const css = await postcss([tailwindcss(tailwindConfig)]).process(await readFile(stylesheet, 'utf8'), { from: stylesheet.pathname });
  const classes = html.match(/^<\w+ class="([^"]+)"/)![1].trim().split(/\s+/);
  const styles = new Map<string, string>();
  css.root.walkRules(rule => {
    if (rule.selectors.some(selector => classes.some(name => selector === `.${name}`))) {
      rule.walkDecls(declaration => { styles.set(declaration.prop, declaration.value); });
    }
  });
  return styles;
}

test('minimal advocacy borders survive the application CSS build', async () => {
  const styles = await builtStyles(render(h(Hashtags)));
  assert.equal(styles.get('font-size'), '0.875rem');
  assert.equal(styles.get('border'), '0');
  assert.equal(styles.get('padding-inline'), '0');
});

test('button variants survive the application CSS build', async () => {
  const solid = await builtStyles(render(h(Button, { children: 'Search' })));
  assert.match(solid.get('background-color')!, /^rgb\(11 79 217/);
  assert.match(solid.get('color')!, /^rgb\(255 255 255/);
  assert.equal(solid.get('height'), '2.75rem', 'Buttons and inputs share a height');
  const ghost = await builtStyles(render(h(Button, { variant: 'ghost', children: 'Clear' })));
  assert.equal(ghost.get('background-color'), 'transparent');
});

test('text colors meet WCAG AA contrast on the backgrounds they are used on', () => {
  const luminance = (hex: string) => [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    .reduce((total, value, index) => total + value * [0.2126, 0.7152, 0.0722][index], 0);
  const contrast = (a: string, b: string) => { const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y); return (light + 0.05) / (dark + 0.05); };
  for (const text of ['ink', 'ink-2', 'ink-3', 'navy', 'navy-ink', 'error'] as const) for (const background of ['paper', 'paper-2', 'navy-tint'] as const) {
    assert.ok(contrast(colors[text], colors[background]) >= 4.5, `${text} on ${background}`);
  }
  for (const background of ['navy', 'navy-2', 'navy-ink'] as const) assert.ok(contrast(colors.paper, colors[background]) >= 4.5, `white on ${background}`);
});

test('navigation has one set of links, an active page, and a reachable skip target', () => {
  const html = render(h(StaticRouter, { location: '/about', children: h(Header) }));
  assert.match(html, /href="#main-content"/);
  assert.match(html, /aria-label="Main navigation"/);
  assert.match(html, /aria-current="page"[^>]*href="\/about"/);
  assert.equal((html.match(/href="\/about"/g) || []).length, 1);
  assert.match(html, /href="\/"[^>]*>Home<\/a>/);
  for (const part of [html, render(h(StaticRouter, { location: '/', children: h(Footer) }))]) assert.match(part, /href="\/design"[^>]*>Design<\/a>/);
  assert.doesNotMatch(html, /href="\/people"/, 'Main navigation must not offer a duplicate browsing page');
  assert.doesNotMatch(html, /#OpenSALN|#PublicSALNNow/);
});

test('the skip link targets the actual main content landmark', () => {
  const html = render(h(StaticRouter, { location: '/about', children: h(About) }));
  assert.match(html, /href="#main-content"/);
  assert.match(html, /<main id="main-content" tabindex="-1"/);
  assert.equal((html.match(/id="main-content"/g) ?? []).length, 1);
  assert.ok(html.indexOf('id="main-content"') < html.indexOf('About SALN Tracker PH'));
});

test('footer separates advocacy from the site description', () => {
  const html = render(h(StaticRouter, { location: '/', children: h(Footer) }));
  assert.match(html, /Figures reflect declared assets, liabilities and net worth/);
  const advocacy = html.slice(html.indexOf('<aside'));
  assert.match(advocacy, /Advocacy · SALN Tracker PH/);
  assert.match(advocacy, /#OpenSALN #PublicSALNNow/);
  assert.doesNotMatch(html.slice(0, html.indexOf('<aside')), /#OpenSALN|#PublicSALNNow/);
});

test('evidence, empty state, and table preserve source and accessibility semantics', () => {
  const row = render(h(EvidenceRow, { title: '2024 SALN', href: '/documents/one', metadata: 'Document only' }));
  assert.match(row, /Source Document/);
  assert.match(row, /href="\/documents\/one"/);
  assert.match(row, /Document only/);
  assert.match(render(h(EmptyState)), /No SALN documents available/);
  const table = render(h(ArchiveTable, { caption: 'Source Documents', children: h('tbody', null, h('tr', null, h('td', null, '2024'))) }));
  assert.match(table, /role="region" aria-labelledby="([^"]+)" tabindex="0"/);
  const captionId = table.match(/aria-labelledby="([^"]+)"/)![1];
  assert.ok(table.includes(`<caption id="${captionId}">Source Documents</caption>`));
});

test('form labels, hint, caller description, and errors stay attached to the input', () => {
  const html = render(h(TextField, { id: 'source-url', name: 'url', label: 'Source URL', type: 'url', required: true, hint: 'Use a public source.', error: 'Enter a valid URL.', 'aria-describedby': 'privacy' }));
  assert.match(html, /for="source-url"/);
  assert.match(html, /type="url"/);
  assert.match(html, /required=""/);
  assert.match(html, /aria-describedby="privacy source-url-hint source-url-error"/);
  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /id="source-url-error"/);
  assert.doesNotMatch(render(h(TextField, { id: 'search', label: 'Find a Person' })), /aria-invalid|aria-describedby/);
});

test('loading prevents repeat actions and collapsed content uses native keyboard behavior', () => {
  const button = render(h(Button, { loading: true, children: 'Search' }));
  assert.match(button, /disabled=""/);
  assert.match(button, /aria-busy="true"/);
  assert.match(button, /aria-hidden="true"/);
  const disclosure = render(h(CollapsibleSection, { title: 'Senate', count: 24, children: h('a', { href: '/person/one' }, 'Person') }));
  assert.match(disclosure, /^<details[^>]*><summary>/);
  assert.doesNotMatch(disclosure, /<details[^>]* open/);
  assert.match(render(h(CollapsibleSection, { title: 'Senate', count: 24, defaultExpanded: true, children: 'People' })), /<details[^>]* open=""/);
});
