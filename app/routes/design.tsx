import { type ReactNode } from 'react';
import { Link } from 'react-router';
import { FinancialTotals } from '../components/FinancialTotals';
import { OfficialPortrait } from '../components/OfficialPortrait';
import { Footer } from '../components/layout/Footer';
import { Header } from '../components/layout/Header';
import { PageMasthead } from '../components/layout/PageMasthead';
import { AdvocacyPanel, ArchiveTable, EmptyState, TextField } from '../components/ui/Archive';
import { Button } from '../components/ui/Button';
import { Hashtags } from '../components/ui/Hashtags';
import { colors } from '../design/tokens';

export function meta() {
  return [
    { title: 'Design system | SALN Tracker PH' },
    { name: 'description', content: 'Styles, components, and accessibility guidance for SALN Tracker PH.' },
    { name: 'robots', content: 'noindex' },
  ];
}

const sections = {
  colors: 'Colors',
  type: 'Typography',
  mastheads: 'Mastheads',
  actions: 'Actions and forms',
  records: 'Records',
  messages: 'Messages',
  advocacy: 'Advocacy',
  rules: 'Accessibility and content',
};

const colorRoles = {
  navy: 'Links, primary buttons, and focus',
  'navy-2': 'Hero bands and button hover',
  'navy-ink': 'Footer and dark blue actions',
  'navy-tint': 'Active navigation and advocacy',
  ink: 'Headings, names, and amounts',
  'ink-2': 'Body text and supporting details',
  'ink-3': 'Labels and small details',
  error: 'Form validation errors',
  paper: 'Main reading surface',
  'paper-2': 'Light mastheads, tables, and notices',
  rule: 'Borders and dividers',
  'rule-strong': 'Borders that need emphasis',
} satisfies Record<keyof typeof colors, string>;

const typeScale = [
  { className: 'page-masthead-title', sample: 'SALN records', use: 'Figtree Bold · Page title' },
  { className: 'font-serif-ed text-2xl font-semibold', sample: 'Find an official', use: 'Figtree Semibold · Section heading' },
  { className: 'archive-figure text-[1.75rem] font-bold', sample: '₱12,345,678.90', use: 'Figtree Bold · Tabular figures' },
  { className: 'text-ed-ink-2', sample: 'Figures reflect declared assets, liabilities and net worth.', use: 'Inter · Body and interface text' },
  { className: 'archive-label', sample: 'Declared net worth', use: 'JetBrains Mono · Short labels' },
];

const exampleSummary = {
  declaredNetWorth: '10000000.00',
  totalAssets: '12345678.90',
  totalLiabilities: '2345678.90',
};

const guidelines = [
  { title: 'Keyboard and touch', description: 'Keep focus outlines visible. Give buttons, fields, and navigation links touch targets at least 44 pixels high.' },
  { title: 'Headings and labels', description: 'Use one page title and keep heading levels in order. Put field labels above inputs and attach any error to its field.' },
  { title: 'Neutral records', description: 'Style amounts consistently. Reserve red for form errors and show “Not recorded” when the source has no value.' },
  { title: 'Source evidence', description: 'Keep filing dates at the precision given by the source. Link people to the original evidence where available.' },
];

function Section({ id, children }: { id: keyof typeof sections; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border border-ed-rule bg-ed-paper">
      <h2 id={id} className="scroll-mt-32 border-b border-ed-rule px-4 py-3.5 text-lg md:px-5 md:py-4">{sections[id]}</h2>
      <div className="space-y-4 p-4 md:p-5">{children}</div>
    </section>
  );
}

export default function DesignSystem() {
  return <>
    <Header />
    <main id="main-content" tabIndex={-1}>
      <PageMasthead variant="hero" title="Design system" lede="Styles, components, and patterns for the SALN archive." />
      <nav aria-label="On this page" className="border-b border-ed-rule bg-ed-paper-2">
        <ul className="archive-container flex gap-1 overflow-x-auto [scrollbar-width:thin] lg:flex-wrap">
          {Object.entries(sections).map(([id, label]) => (
            <li key={id} className="shrink-0">
              <a className="inline-flex min-h-11 items-center whitespace-nowrap border-b-2 border-transparent px-3 font-serif-ed text-sm font-semibold text-ed-ink-2 hover:border-ed-navy hover:bg-ed-navy-tint hover:text-ed-navy hover:no-underline focus-visible:-outline-offset-4" href={`#${id}`}>
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="archive-container space-y-5 py-5 md:py-7">
        <Section id="colors">
          <p className="max-w-prose text-ed-ink-2">Ink keeps records legible on paper and tinted surfaces. BetterGov blue marks actions and navigation.</p>
          <dl className="grid grid-cols-2 gap-px border border-ed-rule bg-ed-rule sm:grid-cols-3 lg:grid-cols-4">
            {Object.entries(colorRoles).map(([name, role]) => {
              const value = colors[name as keyof typeof colors];
              return (
                <div key={name} className="min-w-0 bg-ed-paper">
                  <div aria-hidden="true" className="h-9 border-b border-ed-rule md:h-12" style={{ backgroundColor: value }} />
                  <div className="space-y-1 px-3 py-2.5 md:px-4 md:py-3">
                    <dt className="break-words font-mono-ed text-xs font-medium">ed-{name}</dt>
                    <dd className="font-mono-ed text-xs uppercase text-ed-ink-2">{value}</dd>
                    <dd className="text-[0.8125rem] leading-snug text-ed-ink-2">{role}</dd>
                  </div>
                </div>
              );
            })}
          </dl>
        </Section>

        <Section id="type">
          <ul className="divide-y divide-ed-rule border-y border-ed-rule">
            {typeScale.map(({ className, sample, use }) => (
              <li key={use} className="space-y-2 py-4 sm:py-5">
                <p className={className}>{sample}</p>
                <p className="archive-muted text-sm">{use}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="mastheads">
          <p className="max-w-prose text-ed-ink-2">Use the flat blue band for overview pages and the light band for individual records.</p>
          <div className="grid gap-4 [&>header]:border [&>header]:py-6 [&>header_.page-masthead-title]:text-2xl">
            <PageMasthead titleAs="p" variant="hero" title="SALN records" lede="Browse public officials and their available declarations." />
            <PageMasthead titleAs="p" title="Source Documents" lede="Find the original declaration and its provenance." />
          </div>
        </Section>

        <Section id="actions">
          <div className="space-y-4 border border-ed-rule bg-ed-paper-2 p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-3">
              <Button>Search</Button>
              <Button variant="ghost">Clear</Button>
              <Button loading>Searching</Button>
              <Button disabled>Unavailable</Button>
            </div>
            <Link className="arrow-link" to="/">Browse officials<span aria-hidden="true">→</span></Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField id="example-search" label="Name, position, or agency" type="search" hint="Enter any part of an official’s name." />
            <TextField id="example-url" label="Source URL" type="url" error="Enter a web address that starts with https://" />
          </div>
        </Section>

        <Section id="records">
          <p className="max-w-prose text-ed-ink-2">Use the official’s name as the profile link and initials when a portrait is unavailable. These sample records use fictional names and amounts.</p>
          <div className="official-grid">
            <article className="official-card" aria-label="Example record with declared totals">
              <div className="official-card-photo">
                <OfficialPortrait slug="example-juana" name="Juana Dela Cruz" />
              </div>
              <div className="official-card-content">
                <header className="official-card-heading"><h3>Juana Dela Cruz</h3><p className="official-card-office">Representative</p></header>
                <div className="official-card-record space-y-2">
                  <p><span className="archive-flag">2024</span></p>
                  <FinancialTotals summary={exampleSummary} row />
                </div>
                <footer className="official-card-footer"><span className="archive-muted">1 SALN entry</span></footer>
              </div>
            </article>
            <article className="official-card" aria-label="Example record without transcribed totals">
              <div className="official-card-photo">
                <OfficialPortrait slug="example-andres" name="Andres Santos" />
              </div>
              <div className="official-card-content">
                <header className="official-card-heading"><h3>Andres Santos</h3><p className="official-card-office">Mayor</p></header>
                <div className="official-card-record space-y-2">
                  <p className="archive-label">Declared net worth</p>
                  <p className="font-semibold">Totals not transcribed</p>
                  <p className="archive-muted text-sm">The original Source Document is available.</p>
                </div>
                <footer className="official-card-footer"><span className="archive-muted">1 Source Document</span></footer>
              </div>
            </article>
          </div>
          <section aria-labelledby="example-entry" className="entry-row border-b">
            <header className="space-y-2">
              <h3 id="example-entry">2024 SALN entry</h3>
              <p className="archive-muted text-sm">Filed 2025-04-29</p>
            </header>
            <FinancialTotals summary={exampleSummary} />
          </section>
          <ArchiveTable caption="Example assets">
            <thead><tr><th scope="col">Description</th><th scope="col">Value</th><th scope="col">Source note</th></tr></thead>
            <tbody>
              <tr><td>House and lot</td><td className="archive-figure">₱8,000,000.00</td><td>Page 1</td></tr>
              <tr><td>Cash in bank</td><td className="archive-figure">₱4,345,678.90</td><td>Not recorded</td></tr>
            </tbody>
          </ArchiveTable>
        </Section>

        <Section id="messages">
          <aside className="archive-notice space-y-1" aria-label="Example notice">
            <h3>Public-office details are unverified</h3>
            <p>The available sources do not confirm this tenure.</p>
          </aside>
          <EmptyState title="No matching profiles"><p>Try a shorter name or clear the search.</p></EmptyState>
        </Section>

        <Section id="advocacy">
          <p className="max-w-prose text-ed-ink-2">Keep campaign language and calls to action within a labeled advocacy panel.</p>
          <AdvocacyPanel title="Help make public declarations easier to find"><Hashtags /></AdvocacyPanel>
        </Section>

        <Section id="rules">
          <ul className="grid gap-px border border-ed-rule bg-ed-rule sm:grid-cols-2">
            {guidelines.map(({ title, description }) => (
              <li key={title} className="bg-ed-paper p-4 sm:p-5">
                <h3 className="mb-2">{title}</h3>
                <p className="text-sm text-ed-ink-2">{description}</p>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </main>
    <Footer />
  </>;
}
