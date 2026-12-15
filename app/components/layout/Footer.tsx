import { Link } from 'react-router';
import { Hashtags } from '../ui/Hashtags';

const repository = `https://github.com/${import.meta.env?.VITE_GITHUB_REPO || 'JHNLWHD/saln-tracker-ph'}`;

export function Footer() {
  return (
    <footer className="site-footer on-navy">
      <div className="archive-container">
        <div className="site-footer-top">
          <div className="site-footer-brand">
            <a href="https://bettergov.ph/" target="_blank" rel="noopener noreferrer" className="site-footer-logo-link">
              <img src="/bettergov-logo-white.webp" alt="BetterGov.ph" width={1280} height={320} loading="lazy" />
            </a>
            <p className="site-footer-description">Explore the SALNs of public officials in the Philippines. Figures reflect declared assets, liabilities and net worth.</p>
            <a href={repository} target="_blank" rel="noopener noreferrer" className="site-footer-source">Source code</a>
          </div>
          <nav aria-label="Explore" className="site-footer-nav">
            <p className="site-footer-heading">Explore</p>
            <ul className="site-footer-links">
              <li><Link to="/">Officials directory</Link></li>
              <li><Link to="/about">About SALN Tracker PH</Link></li>
              <li><Link to="/source-tip">Suggest a source</Link></li>
            </ul>
          </nav>
          <div>
            <nav aria-label="Resources" className="site-footer-nav">
              <p className="site-footer-heading">Resources</p>
              <ul className="site-footer-links">
                <li><Link to="/resources">SALN forms and guidance</Link></li>
                <li><a href="/data/archive.json">Public data snapshot</a></li>
                <li><a href="https://bettergov.ph/" target="_blank" rel="noopener noreferrer">BetterGov.ph Portal</a></li>
                <li><a href="https://discord.com/invite/5xBQmjWm" target="_blank" rel="noopener noreferrer">Join the community</a></li>
              </ul>
            </nav>
            <aside aria-label="Advocacy" className="site-footer-advocacy"><Hashtags /></aside>
          </div>
        </div>
        <div className="site-footer-bottom">
          <p>Sources are linked on each official’s profile.</p>
          <p>SALN Tracker PH · <a href={`${repository}/blob/main/LICENSE`} target="_blank" rel="noopener noreferrer">MIT code license</a></p>
        </div>
      </div>
    </footer>
  );
}
