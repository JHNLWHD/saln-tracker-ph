import { Link, NavLink } from 'react-router';

const betterGovSites = [
  { name: 'Salaries', url: 'https://salaries.bettergov.ph' },
  { name: 'Dynasties', url: 'https://dynasties.bettergov.ph' },
  { name: 'About BetterGov.ph', url: 'https://about.bettergov.ph' },
];

export function Header() {
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <div className="site-strip on-navy">
        <p className="archive-container">A volunteer project by <a href="https://bettergov.ph/" target="_blank" rel="noopener noreferrer">BetterGov.ph</a>
          {import.meta.env?.SALN_RECOVERY && <span className="sm:ml-auto">Showing saved records. Recent updates may be missing.</span>}
        </p>
      </div>
      <header className="site-header">
        <div className="archive-container">
          <div className="site-header-brand">
            <Link to="/" className="site-brand" aria-label="SALN Tracker PH home">
              <img src="/bettergov-logo-blue.png" width={800} height={200} alt="" />
              <span className="site-brand-copy">
                <strong>SALN Tracker PH</strong>
                <span>Statements of Assets, Liabilities and Net Worth</span>
              </span>
            </Link>
            <Link to="/source-tip" className="site-header-source archive-button archive-button-solid">Submit a source</Link>
          </div>
          <nav aria-label="Main navigation" className="site-nav">
            <div className="site-nav-main">
              <NavLink to="/" end>Home</NavLink>
              <NavLink to="/about">About</NavLink>
              <NavLink to="/resources">Resources</NavLink>
            </div>
            <div className="site-nav-related">
              {betterGovSites.map(({ name, url }) => <a key={url} href={url}>{name}<span aria-hidden="true">↗</span></a>)}
            </div>
          </nav>
        </div>
      </header>
    </>
  );
}
