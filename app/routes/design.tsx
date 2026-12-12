import { type ReactNode } from 'react';
import { Link } from 'react-router';
import { FinancialTotals } from '../components/FinancialTotals';
import { Footer } from '../components/layout/Footer';
import { Header } from '../components/layout/Header';
import { PageMasthead } from '../components/layout/PageMasthead';
import { AdvocacyPanel, ArchiveTable, EmptyState, TextField } from '../components/ui/Archive';
import { Button } from '../components/ui/Button';
import { CollapsibleSection } from '../components/ui/CollapsibleSection';
import { Hashtags } from '../components/ui/Hashtags';
import { colors } from '../design/tokens';

export function meta() {
  return [{ title: 'Design system | SALN Tracker PH' }, { name: 'description', content: 'The colors, type and components SALN Tracker PH is built from.' }, { name: 'robots', content: 'noindex' }];
}

const colorRoles: Record<keyof typeof colors, string> = {
  ink: 'Headings, names and amounts',
  'ink-2': 'Body text and supporting details',
  'ink-3': 'Small labels',
  rule: 'Borders and dividers',
  'rule-strong': 'Borders that need emphasis',
  paper: 'Page background',
  'paper-2': 'Page bands, table headers and notices',
  navy: 'Links, buttons and the current page. Anything in this blue can be clicked.',
  'navy-2': 'Hero bands, the top strip and button hover',
  'navy-ink': 'Footer, link hover and solid buttons on the blue band',
  'navy-tint': 'Current page in the menu, and advocacy',
  error: 'Form errors only',
};

const typeScale = [
  { className: 'page-masthead-title', sample: 'Declared assets and net worth', use: 'Page title. Figtree bold, 26 to 56px. One per page.' },
  { className: 'font-serif-ed text-2xl font-semibold', sample: 'Current officials', use: 'Section heading. Figtree semibold, 24px.' },
  { className: 'font-serif-ed text-lg font-semibold', sample: 'Juana Dela Cruz', use: 'Row title or smaller heading. Figtree semibold, 18px.' },
  { className: 'archive-figure text-[1.75rem] font-bold', sample: '₱12,345,678.90', use: 'Amounts. Figtree with equal-width digits, so columns line up.' },
  { className: '', sample: 'Figures reflect declared assets, liabilities and net worth.', use: 'Body text. Inter, 16px.' },
  { className: 'archive-label', sample: 'Declared net worth', use: 'Label. JetBrains Mono, 11px capitals. A few words, never a sentence.' },
];

const rules = [
  'Keep records neutral. Never use color, an icon or a size change to suggest that an amount is high, low or suspicious.',
  'Red marks a form error and nothing else. It never appears beside a record.',
  'Say when a total or date is missing, for example “Not recorded”. Never show zero, a dash or a blank instead.',
  'Put campaign hashtags and calls to action inside the labeled advocacy panel.',
  'Use square corners and thin rules. Skip shadows, gradients and rounded cards.',
  'Use one solid button per view. If it opens another page, use a link.',
  'Keep buttons, fields and menu links 44px high, and keep the focus outline visible.',
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section aria-labelledby={id} className="space-y-5 border-t border-ed-rule py-10"><h2 id={id}>{title}</h2>{children}</section>;
}

export default function DesignSystem() {
  return <><Header /><main id="main-content" tabIndex={-1}>
    <PageMasthead title="Design system" lede="The colors, type and components SALN Tracker PH is built from." />
    <div className="archive-container [&>section:first-child]:border-t-0">
      <Section id="rules" title="Rules">
        <p className="max-w-2xl">The look comes from the <a className="text-ed-navy underline" href="https://bettergov.ph/design">BetterGov.ph design system</a>. These rules cover what a public record site needs on top of it.</p>
        <ol className="max-w-3xl divide-y divide-ed-rule border-y border-ed-rule">{rules.map((rule, index) => <li key={rule} className="flex gap-4 py-3"><span aria-hidden="true" className="archive-label pt-0.5">{String(index + 1).padStart(2, '0')}</span>{rule}</li>)}</ol>
      </Section>

      <Section id="colors" title="Colors">
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Object.entries(colorRoles).map(([name, role]) => <li key={name} className="flex gap-3">
          <span aria-hidden="true" className="h-12 w-12 shrink-0 border border-ed-rule" style={{ background: colors[name as keyof typeof colors] }} />
          <div className="min-w-0 text-sm"><p className="font-mono-ed text-xs">ed-{name} · {colors[name as keyof typeof colors]}</p><p className="archive-muted">{role}</p></div>
        </li>)}</ul>
      </Section>

      <Section id="type" title="Type">
        <ul className="divide-y divide-ed-rule border-y border-ed-rule">{typeScale.map(({ className, sample, use }) => <li key={use} className="space-y-2 py-5"><p className={className}>{sample}</p><p className="archive-muted text-sm">{use}</p></li>)}</ul>
      </Section>

      <Section id="mastheads" title="Page mastheads">
        <p className="max-w-2xl">A masthead opens the page and holds its title. Use the blue one for the home page and the light one everywhere else.</p>
        <div className="space-y-5 [&>header]:border [&>header]:border-ed-rule">
          <PageMasthead titleAs="p" variant="hero" title="A front door" lede="One sentence that says what people can do here." />
          <PageMasthead titleAs="p" title="Any other page" lede="One sentence that says what people can do here." />
        </div>
      </Section>

      <Section id="actions" title="Buttons and links">
        <div className="flex flex-wrap items-center gap-4"><Button>Search</Button><Button variant="ghost">Clear</Button><Button loading>Searching</Button><Button disabled>Unavailable</Button></div>
        <p>Links in text are blue and underlined, like this one to the <Link className="text-ed-navy underline" to="/about">About page</Link>.</p>
        <p><Link className="arrow-link" to="/">Browse officials<span aria-hidden="true">→</span></Link></p>
      </Section>

      <Section id="forms" title="Forms">
        <div className="grid max-w-3xl gap-6 sm:grid-cols-2">
          <TextField id="example-search" label="Name, position or agency" type="search" hint="Labels stay visible above the field." />
          <TextField id="example-url" label="Source URL" type="url" error="Enter a web address that starts with https://" />
        </div>
      </Section>

      <Section id="records" title="Records">
        <p className="max-w-2xl">The people and amounts in these examples are made up.</p>
        <CollapsibleSection title="Example group" count={2} defaultExpanded>
          <article aria-label="Example record" className="official-row">
            <header><h3>Juana Dela Cruz</h3><p className="archive-muted mt-1 text-sm">Example position</p></header>
            <div className="official-row-entry"><p><span className="archive-flag">2024</span></p><FinancialTotals row summary={{ declaredNetWorth: '10000000.00', totalAssets: '12345678.90', totalLiabilities: '2345678.90' }} /></div>
            <div className="official-row-meta"><span>1 SALN entry</span><span className="arrow-link">View all entries<span aria-hidden="true">→</span></span></div>
          </article>
          <article aria-label="Example record with missing totals" className="official-row">
            <header><h3>Jose Example</h3><p className="archive-muted mt-1 text-sm">Example position</p></header>
            <div className="official-row-entry"><p><span className="archive-flag">2023</span></p><FinancialTotals row summary={{ declaredNetWorth: null, totalAssets: null, totalLiabilities: '0.00' }} /></div>
            <div className="official-row-meta"><span>1 SALN entry</span><span className="arrow-link">View all entries<span aria-hidden="true">→</span></span></div>
          </article>
        </CollapsibleSection>
        <p className="max-w-2xl">A profile lists each year as a ruled entry, with the filing details on the left and the amounts and sources on the right.</p>
        <section aria-label="Example entry" className="entry-row border-b">
          <header className="space-y-2"><h3>2024 SALN entry</h3><p className="archive-muted text-sm">Filing date: 2025-04-29 · Recorded status: Not recorded</p></header>
          <div className="min-w-0 space-y-4"><FinancialTotals summary={{ declaredNetWorth: '10000000.00', totalAssets: '12345678.90', totalLiabilities: '2345678.90' }} /><p className="archive-muted text-sm">Source and recorded items follow here.</p></div>
        </section>
        <ArchiveTable caption="Example assets">
          <thead><tr><th scope="col">Description</th><th scope="col">Value</th><th scope="col">Source note</th></tr></thead>
          <tbody>
            <tr><td>House and lot</td><td className="archive-figure">₱8,000,000.00</td><td>Page 1</td></tr>
            <tr><td>Cash in bank</td><td className="archive-figure">₱4,345,678.90</td><td>Not recorded</td></tr>
          </tbody>
        </ArchiveTable>
      </Section>

      <Section id="messages" title="Messages">
        <aside className="archive-notice space-y-1" aria-label="Example notice"><h3>Public-office details are not verified</h3><p>A notice explains a limit on the record. It does not sound an alarm.</p></aside>
        <EmptyState title="No matching profiles"><p>Say what happened, then offer a next step.</p></EmptyState>
      </Section>

      <Section id="advocacy" title="Advocacy">
        <p className="max-w-2xl">Campaign content always sits in this labeled panel, apart from records.</p>
        <AdvocacyPanel title="Example call to action"><p>Help make public declarations easier to find.</p><Hashtags /></AdvocacyPanel>
      </Section>
    </div>
  </main><Footer /></>;
}
