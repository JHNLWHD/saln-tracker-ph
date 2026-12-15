import { formatAmount } from '../archive/financial';

export const summaryLabels = { totalAssets: 'Total assets', totalLiabilities: 'Total liabilities', declaredNetWorth: 'Declared net worth' };

/** Use `row` for the more compact amounts shown in directory cards. */
export function FinancialTotals({ summary, row = false }: { summary: Record<keyof typeof summaryLabels, string | null>; row?: boolean }) {
  return <dl className={row ? 'official-card-totals' : 'grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2'}>
    <div className="col-span-full min-w-0">
      <dt className="archive-label">Declared net worth</dt>
      <dd className={`archive-figure break-all font-bold leading-tight tracking-[-0.02em] ${row ? 'text-lg' : 'mt-1 text-2xl sm:text-[1.75rem]'}`}>{summary.declaredNetWorth === null ? 'Not recorded' : formatAmount(summary.declaredNetWorth)}</dd>
    </div>
    {(['totalAssets', 'totalLiabilities'] as const).map(field => <div className="min-w-0" key={field}>
      <dt className="archive-muted text-sm">{summaryLabels[field]}</dt>
      <dd className={row ? 'break-all text-right font-mono-ed text-[0.6875rem] font-medium tabular-nums' : 'archive-figure break-all text-base font-semibold'}>{summary[field] === null ? 'Not recorded' : formatAmount(summary[field])}</dd>
    </div>)}
  </dl>;
}
