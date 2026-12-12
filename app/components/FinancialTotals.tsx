import { formatAmount } from '../archive/financial';

export const summaryLabels = { totalAssets: 'Total assets', totalLiabilities: 'Total liabilities', declaredNetWorth: 'Declared net worth' };

/** `row` lays the three amounts side by side for a directory row. Full class names: Tailwind cannot see built ones. */
export function FinancialTotals({ summary, row = false }: { summary: Record<keyof typeof summaryLabels, string | null>; row?: boolean }) {
  return <dl className={row ? 'grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-[1.3fr_1fr_1fr]' : 'grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2'}>
    <div className={row ? 'min-w-0' : 'sm:col-span-2'}>
      <dt className="archive-label">Declared net worth</dt>
      <dd className={`archive-figure mt-1 break-all font-bold leading-tight tracking-[-0.02em] ${row ? 'text-xl' : 'text-2xl sm:text-[1.75rem]'}`}>{summary.declaredNetWorth === null ? 'Not recorded' : formatAmount(summary.declaredNetWorth)}</dd>
    </div>
    {(['totalAssets', 'totalLiabilities'] as const).map(field => <div className="min-w-0" key={field}>
      <dt className="archive-muted text-sm">{summaryLabels[field]}</dt>
      <dd className="archive-figure break-all text-base font-semibold">{summary[field] === null ? 'Not recorded' : formatAmount(summary[field])}</dd>
    </div>)}
  </dl>;
}
