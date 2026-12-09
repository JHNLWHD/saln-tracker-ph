import { parsePartialDate } from '../db/validation';

export interface LegacySourceLinks {
  urls: string[];
  issue: number;
  reviewedAt: string;
  reviewedBy: string;
}

/** Keep the original single-reference behavior for entries without a correction. */
export function legacySourceHref(value: string) {
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return undefined;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? value : undefined; }
  catch { return undefined; }
}

/** Validate one explicit destination without changing or segmenting its text. */
export function explicitSourceHref(value: unknown): value is string {
  return typeof value === 'string' && Boolean(value) && !/^ | $/.test(value) && !/[\u0080-\u009f\uD800-\uDFFF]/u.test(value)
    && (value.startsWith('/') || /^https?:\/\/[^/?#\s]+/i.test(value))
    && !/^https?:\/\/[^/?#]*@/i.test(value)
    && legacySourceHref(value) === value;
}

export function validLegacySourceLinks(value: unknown): value is LegacySourceLinks {
  if (!value || typeof value !== 'object') return false;
  const row = value as LegacySourceLinks;
  const valid = Array.isArray(row.urls) && row.urls.length > 0 && row.urls.every(explicitSourceHref)
    && new Set(row.urls).size === row.urls.length
    && Number.isSafeInteger(row.issue) && row.issue > 0
    && typeof row.reviewedBy === 'string' && Boolean(row.reviewedBy.trim())
    && typeof row.reviewedAt === 'string';
  if (!valid) return false;
  try { return parsePartialDate(row.reviewedAt)?.precision === 'day'; }
  catch { return false; }
}

export const legacySourceIssueUrl = (issue: number) => `https://github.com/JHNLWHD/saln-tracker-ph/issues/${issue}`;
