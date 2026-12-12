import type { DirectoryFilters } from './types';

const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' });
export const directoryToday = () => dateFormat.format(new Date());

export const searchText = (value: string) => value.normalize('NFC').toLocaleLowerCase('en-PH');

/** People per directory page. */
export const directoryPageSize = 30;

export function directoryFilters(params: URLSearchParams): DirectoryFilters {
  const allowed = ['q', 'office', 'jurisdiction', 'tenure', 'documents', 'year', 'page'];
  for (const key of params.keys()) if (!allowed.includes(key) || params.getAll(key).length !== 1) throw new Error('Unsupported or repeated directory filter');
  const get = (key: string) => (params.get(key) ?? '').trim();
  const q = get('q'), office = get('office'), jurisdiction = get('jurisdiction'), tenure = get('tenure'), documents = get('documents'), year = get('year'), page = get('page') || '1';
  if ([q, office, jurisdiction].some(value => value.length > 128) || !['', 'current', 'former'].includes(tenure) || !['', 'available', 'none'].includes(documents) || (year && !/^(?!0000)\d{4}$/.test(year)) || !/^[1-9]\d{0,5}$/.test(page)) throw new Error('Invalid directory filter');
  return { q, office, jurisdiction, tenure: tenure as DirectoryFilters['tenure'], documents: documents as DirectoryFilters['documents'], year, page: Number(page) };
}

export function directoryHref(filters: DirectoryFilters, page: number, view?: 'reviewed') {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, page })) if (value !== '' && !(key === 'page' && value === 1)) params.set(key, String(value));
  if (view) params.set('view', view);
  return `/people${params.size ? `?${params}` : ''}`;
}
