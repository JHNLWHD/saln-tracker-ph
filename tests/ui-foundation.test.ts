import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import tailwindConfig from '../tailwind.config';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { register } from 'node:module';
import { StaticRouter, StaticRouterProvider, createStaticHandler, createStaticRouter } from 'react-router';
import { Header } from '../app/components/layout/Header';
import About from '../app/routes/about';
import { Footer } from '../app/components/layout/Footer';
import { LegacyDirectory, LegacyPersonProfile } from '../app/components/LegacyRecords';
import { ArchiveHome } from '../app/components/ArchiveHome';
import { ArchiveTable, EvidenceRow, EmptyState, TextField } from '../app/components/ui/Archive';
import { Button } from '../app/components/ui/Button';
import { CollapsibleSection } from '../app/components/ui/CollapsibleSection';
import { Hashtags } from '../app/components/ui/Hashtags';
import { colors } from '../app/design/tokens';
import Resources from '../app/routes/resources';
import SourceTip from '../app/routes/source-tip';
import DesignSystem, { meta as designMeta } from '../app/routes/design';
import People, { ErrorBoundary as PeopleError } from '../app/routes/people';
import { PersonProfile } from '../app/components/PersonProfile';

// root.tsx imports its stylesheet as a URL, which Node cannot load; stand in an empty module for CSS.
register('data:text/javascript,' + encodeURIComponent("export async function load(url, context, next) { return /\\.css(\\?|$)/.test(url) ? { format: 'module', source: 'export default \"\"', shortCircuit: true } : next(url, context); }"));
const { ErrorBoundary: RootError } = await import('../app/root');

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
  assert.match(html, /href="\/source-tip"[^>]*>Submit a source<\/a>/);
  for (const part of [html, render(h(StaticRouter, { location: '/', children: h(Footer) }))]) assert.doesNotMatch(part, /href="\/design"/);
  assert.doesNotMatch(html, /href="\/people"/, 'Main navigation must not offer a duplicate browsing page');
  assert.doesNotMatch(html, /#OpenSALN|#PublicSALNNow/);
});

test('main navigation groups related BetterGov sites after the archive links', () => {
  const html = render(h(StaticRouter, { location: '/', children: h(Header) }));
  const related = html.match(/<div class="site-nav-related">(.*?)<\/div><\/nav>/)?.[1];
  assert.ok(related);
  assert.match(related, /href="https:\/\/salaries\.bettergov\.ph">Salaries</);
  assert.match(related, /href="https:\/\/dynasties\.bettergov\.ph">Dynasties</);
  assert.match(related, /href="https:\/\/about\.bettergov\.ph">About BetterGov\.ph</);
});

test('the skip link targets the actual main content landmark', () => {
  const html = render(h(StaticRouter, { location: '/about', children: h(About) }));
  assert.match(html, /href="#main-content"/);
  assert.match(html, /<main id="main-content" tabindex="-1"/);
  assert.equal((html.match(/id="main-content"/g) ?? []).length, 1);
  assert.ok(html.indexOf('id="main-content"') < html.indexOf('About SALN Tracker PH'));
});

test('footer groups archive links and keeps advocacy separate from the site description', () => {
  const html = render(h(StaticRouter, { location: '/', children: h(Footer) }));
  assert.match(html, /Figures reflect declared assets, liabilities and net worth/);
  assert.match(html, /<nav\b[^>]*aria-label="[^"]*\bExplore\b[^"]*"|<h[2-6]\b[^>]*>Explore<\/h[2-6]>/);
  assert.match(html, /<nav\b[^>]*aria-label="[^"]*\bResources\b[^"]*"|<h[2-6]\b[^>]*>Resources<\/h[2-6]>/);
  assert.match(html, /href="\/source-tip"/);
  assert.match(html, /href="https:\/\/discord\.com\/invite\//);
  const advocacy = html.match(/<aside\b[^>]*aria-label="Advocacy"[^>]*>[\s\S]*?<\/aside>/)?.[0];
  assert.ok(advocacy);
  assert.match(advocacy, /#OpenSALN #PublicSALNNow/);
  assert.doesNotMatch(html.replace(advocacy, ''), /#OpenSALN|#PublicSALNNow/);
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

/** Renders a route component or error boundary inside a real static data router, as the server does. */
async function routed(route: { Component?: () => ReturnType<typeof h>; ErrorBoundary?: () => ReturnType<typeof h>; loader?: () => never }) {
  const routes = [{ path: '/', ...route }];
  const context = await createStaticHandler(routes).query(new Request('http://localhost/'));
  assert.ok(!(context instanceof Response));
  return render(h(StaticRouterProvider, { router: createStaticRouter(routes, context), context, hydrate: false }));
}

test('every page opens with one masthead holding its only h1, with no eyebrow label', async () => {
  const profile = { id: 'a', slug: 'a', name: 'A Person', position: 'Senator', agency: 'LEGISLATIVE', status: 'active', term_start: null, term_end: null, saln_records: [{ year: 2024, total_assets: 2, total_liabilities: null, net_worth: 1, date_filed: null, status: null, source_url: null, source_description: null, assets: [], liabilities: [] }] };
  const record = {
    person: { id: 'p', slug: 'p', canonicalName: 'Sample Person', nameVariants: [], legacySlugs: [], eligibility: 'eligible' as const },
    offices: [], tenures: [], constituencies: [], jurisdictions: [], electoralTerms: [], filings: [], sourceDocuments: [], financialSummaries: [],
  };
  const directory = { rows: [], total: 0, page: 1, pageSize: 20, offices: [], jurisdictions: [] };
  const filters = { q: '', office: '', jurisdiction: '', tenure: '' as const, documents: '' as const, year: '', page: 1 };
  const reject = (status: number) => () => { throw new Response('', { status }); };
  const page = (element: ReturnType<typeof h>) => render(h(StaticRouter, { location: '/' }, element));
  const pages = {
    directory: page(h(LegacyDirectory, { data: { capturedAt: '', profiles: [profile] } })),
    profile: page(h(LegacyPersonProfile, { profile })),
    home: page(h(ArchiveHome, { data: { rosters: [], recentlyAdded: [] } })),
    about: page(h(About)),
    resources: page(h(Resources)),
    design: page(h(DesignSystem)),
    person: page(h('main', null, h(PersonProfile, { record }))),
    rootError: page(h(RootError, { error: { status: 404, statusText: 'Not Found', internal: true, data: '' } } as never)),
    people: await routed({ Component: () => h(People, { loaderData: { filters, directory } } as never) }),
    sourceTip: await routed({ Component: () => h(SourceTip, { loaderData: { configured: true, personHint: '' }, actionData: undefined } as never) }),
    peopleInvalid: await routed({ loader: reject(400), ErrorBoundary: PeopleError }),
    peopleUnavailable: await routed({ loader: reject(500), ErrorBoundary: PeopleError }),
  };
  // The Design page shows example mastheads whose title is a p, so only it has them; all else has none.
  const exampleTitles: Record<string, number> = { design: 2 };
  for (const [name, page] of Object.entries(pages)) {
    const html = page.replace(/^[\s\S]*?<main[^>]*>|<\/main>[\s\S]*$/g, '');
    assert.ok(html.startsWith('<header class="page-masthead'), `${name}: opens with the masthead`);
    assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1, name);
    assert.doesNotMatch(html, /<h1 [^>]*class/, `${name}: the masthead styles its h1 by selector`);
    assert.equal((html.match(/<h1>/g) ?? []).length, 1, `${name}: the h1 has no attributes`);
    assert.equal((html.match(/<header class="page-masthead[^"]*"><div class="archive-container"><p class="page-masthead-title"/g) ?? []).length, exampleTitles[name] ?? 0, `${name}: example masthead titles`);
    assert.doesNotMatch(html, />(SALN Tracker PH|Person)<\/p>/, `${name}: no eyebrow label`);
  }
  for (const html of [pages.directory, pages.people]) {
    assert.match(html, /<\/header>\s*<div class="archive-container[^"]*"><aside class="directory-scope"/);
    const panel = html.slice(html.indexOf('<section class="directory-panel"'));
    assert.match(panel, /^<section class="directory-panel" aria-labelledby="([^"]+)"><header class="directory-panel-header"><h2 id="\1"/);
    assert.match(panel, /class="directory-panel-status" role="status" aria-live="polite"[\s\S]*?<div class="directory-toolbar"><form[\s\S]*?<div class="directory-panel-body"/);
  }
  assert.match(pages.home, /page-masthead-hero/);
  assert.match(pages.profile, /page-masthead(?!-)[\s\S]*All profiles[\s\S]*<dt>SALN entries<\/dt><dd>1<\/dd>[\s\S]*<dt>Term start<\/dt><dd>Not recorded<\/dd>/);
  assert.match(page(h(LegacyPersonProfile, { profile: { ...profile, term_start: '2022-06-30', term_end: '2028-06-30' } })), /<dt>Term start<\/dt><dd>2022-06-30<\/dd>[\s\S]*<dt>Term end<\/dt><dd>2028-06-30<\/dd>/, 'term start and end sit under their own labels');
  assert.match(page(h(LegacyPersonProfile, { profile: { ...profile, saln_records: [] } })), /<p class="pt-8 md:pt-10">No SALN entries recorded\.<\/p>/, 'a profile without entries says so');
  assert.doesNotMatch(pages.profile, /Office details/, 'term and status details are shown directly');
});

test('the hero masthead title is white and focus on the blue band is white', async () => {
  const stylesheet = new URL('../app/app.css', import.meta.url);
  const css = await postcss([tailwindcss(tailwindConfig)]).process(await readFile(stylesheet, 'utf8'), { from: stylesheet.pathname });
  const declared = (selector: string, prop: string) => {
    let value: string | undefined;
    css.root.walkRules(rule => { if (rule.selectors.includes(selector)) rule.walkDecls(prop, declaration => { value = declaration.value; }); });
    return value;
  };
  assert.match(declared('.page-masthead-hero h1', 'color') ?? '', /^rgb\(255 255 255/);
  assert.equal(declared('.on-navy :focus-visible', 'outline-color'), colors.paper);
  assert.equal(colors.paper, '#ffffff');
});

test('the design system page is kept out of search results', () => {
  assert.deepEqual(designMeta().find((entry) => 'name' in entry && entry.name === 'robots'), { name: 'robots', content: 'noindex' });
});
