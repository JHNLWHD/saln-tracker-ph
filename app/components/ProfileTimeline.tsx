type TimelineItem = { year: string; href: string; count?: number };

export function ProfileTimeline({ items }: { items: TimelineItem[] }) {
  if (!items.length) return null;

  return <nav className="profile-timeline" aria-label="Reporting timeline">
    <p className="profile-timeline-label">Reporting timeline</p>
    <ol>
      {items.map(({ year, href, count }) => <li key={href}>
        <a href={href}>
          <span>{year}</span>
          {count !== undefined && count > 1 && <span className="profile-timeline-count">{count} entries</span>}
        </a>
      </li>)}
    </ol>
  </nav>;
}
