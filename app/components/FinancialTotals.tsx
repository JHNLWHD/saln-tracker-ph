import { formatAmount } from '../archive/financial';

export const summaryLabels = { totalAssets: 'Total assets', totalLiabilities: 'Total liabilities', declaredNetWorth: 'Declared net worth' };

export function FinancialTotals({ summary }: { summary: Record<keyof typeof summaryLabels, string | null> }) {
  return <dl className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
    <div className="sm:col-span-2">
      <dt className="archive-label">Declared net worth</dt>
      <dd className="archive-figure mt-1 break-all text-2xl font-bold leading-tight tracking-[-0.02em] sm:text-[1.75rem]">{summary.declaredNetWorth === null ? 'Not recorded' : formatAmount(summary.declaredNetWorth)}</dd>
    </div>
    {(['totalAssets', 'totalLiabilities'] as const).map(field => <div className="min-w-0" key={field}>
      <dt className="archive-muted text-sm">{summaryLabels[field]}</dt>
      <dd className="archive-figure break-all text-base font-semibold">{summary[field] === null ? 'Not recorded' : formatAmount(summary[field])}</dd>
    </div>)}
  </dl>;
}
