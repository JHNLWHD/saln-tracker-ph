import { Link } from 'react-router';
import { hasLegacyFilters, type LegacyDirectoryFilters, type LegacyDirectoryOptions } from '../archive/legacy-directory';
import { TextField } from './ui/Archive';
import { Button } from './ui/Button';

const controls = [
  { field: 'branch', label: 'Branch', all: 'All branches' },
  { field: 'status', label: 'Status', all: 'All statuses' },
  { field: 'year', label: 'Reporting year', all: 'All years' },
] as const;

export function LegacyFilters({ filters, options }: {
  filters: LegacyDirectoryFilters;
  options: LegacyDirectoryOptions;
}) {
  const filtered = hasLegacyFilters(filters);
  return <form key={JSON.stringify(filters)} method="get" action="/" className="directory-search" aria-label="Search SALNs">
    <div className="directory-search-query">
      <TextField id="legacy-query" name="q" label="Name, position or agency" type="search" placeholder="e.g. president, senator" maxLength={128} defaultValue={filters.q} />
    </div>
    {controls.map(({ field, label, all }) => <div className="archive-field directory-search-select" key={field}>
      <label htmlFor={`legacy-${field}`}>{label}</label>
      <select id={`legacy-${field}`} className="archive-input" name={field} defaultValue={filters[field]}>
        <option value="">{all}</option>
        {options[field].map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        {filters[field] && !options[field].some(option => option.value === filters[field]) && <option value={filters[field]}>{label} unavailable</option>}
      </select>
    </div>)}
    <div className="directory-search-actions">
      <Button type="submit">Search</Button>
      {filtered && <Link to="/" className="arrow-link">Clear filters</Link>}
    </div>
  </form>;
}
