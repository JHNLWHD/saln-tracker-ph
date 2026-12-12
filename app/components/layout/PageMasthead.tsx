import { type ReactNode } from 'react';

/** The band that opens a page and holds its only h1. `hero` is for front doors; `light` is for everything else. */
export function PageMasthead({ before, title, lede, variant = 'light', titleAs: Title = 'h1', children }: {
  /** A link back, shown above the title. */
  before?: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  variant?: 'light' | 'hero';
  /** Use `p` only when a masthead is shown as an example inside another page. */
  titleAs?: 'h1' | 'p';
  children?: ReactNode;
}) {
  return (
    <header className={`page-masthead ${variant === 'hero' ? 'page-masthead-hero on-navy' : ''}`}>
      <div className="archive-container">
        {before}
        <Title className={Title === 'p' ? 'page-masthead-title' : undefined}>{title}</Title>
        {lede && <p className="page-masthead-lede">{lede}</p>}
        {children && <div className="mt-4 md:mt-6">{children}</div>}
      </div>
    </header>
  );
}
