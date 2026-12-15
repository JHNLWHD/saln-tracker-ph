import { type ReactNode } from 'react';

/** The band that opens a page and holds its only h1. `hero` is for front doors; `light` is for everything else. */
export function PageMasthead({ before, title, lede, context, variant = 'light', titleAs: Title = 'h1', aside, children }: {
  /** A link back, shown above the title. */
  before?: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  context?: { left: ReactNode; right?: ReactNode };
  variant?: 'light' | 'hero';
  /** Use `p` only when a masthead is shown as an example inside another page. */
  titleAs?: 'h1' | 'p';
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const content = <>
    {context && <div className="page-masthead-context">
      <p>{context.left}</p>
      {context.right != null && <p>{context.right}</p>}
    </div>}
    {before}
    <Title className={Title === 'p' ? 'page-masthead-title' : undefined}>{title}</Title>
    {lede && <p className="page-masthead-lede">{lede}</p>}
    {children && <div className="mt-4 md:mt-6">{children}</div>}
  </>;

  return (
    <header className={`page-masthead ${variant === 'hero' ? 'page-masthead-hero on-navy' : ''}`}>
      <div className={aside ? 'archive-container page-masthead-with-aside' : 'archive-container'}>
        {aside ? <><div className="min-w-0">{content}</div>{aside}</> : content}
      </div>
    </header>
  );
}
