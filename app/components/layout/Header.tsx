import { Link, NavLink } from 'react-router';
import { PendingLayer } from '../PendingPage';

export function Header() {
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header>
        <div className="site-strip on-navy">
          <p className="archive-container py-2">A volunteer project by <a href="https://bettergov.ph/" target="_blank" rel="noopener noreferrer">BetterGov.ph</a></p>
        </div>
        <div className="site-header">
          <div className="archive-container site-header-inner">
            <Link to="/" className="site-brand" aria-label="SALN Tracker PH home">
              <strong>SALN Tracker <span>PH</span></strong>
              <span className="site-tagline">Public officials and their SALNs</span>
            </Link>
            <nav aria-label="Main navigation" className="site-nav">
              <NavLink to="/" end>Home</NavLink>
              <NavLink to="/about">About</NavLink>
              <NavLink to="/resources">Resources</NavLink>
              <NavLink to="/design">Design</NavLink>
            </nav>
          </div>
        </div>
      </header>
      <PendingLayer />
    </>
  );
}
