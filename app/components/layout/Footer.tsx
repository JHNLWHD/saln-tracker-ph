import { Link } from 'react-router';
import { AdvocacyPanel } from '../ui/Archive';
import { Hashtags } from '../ui/Hashtags';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer-advocacy">
        <div className="archive-container">
          <AdvocacyPanel title="Support public access">
            <p>Help make public declarations easier to find and inspect.</p>
            <Hashtags />
            <p><Link to="/source-tip">Suggest a source for private review</Link></p>
            <p><a href="https://discord.com/invite/5xBQmjWm" target="_blank" rel="noopener noreferrer">Join the community</a></p>
            {import.meta.env?.VITE_GITHUB_REPO && (
              <p><a href={`https://github.com/${import.meta.env.VITE_GITHUB_REPO}`} target="_blank" rel="noopener noreferrer">Contribute on GitHub</a></p>
            )}
          </AdvocacyPanel>
        </div>
      </div>
      <div className="site-footer-record on-navy">
        <div className="archive-container">
          <div>
            <a href="https://bettergov.ph/" target="_blank" rel="noopener noreferrer" className="inline-block"><img src="/bettergov-logo-white.webp" alt="BetterGov.ph" width={160} height={40} loading="lazy" /></a>
            <p className="site-footer-brand mt-4">SALN Tracker PH</p>
            <p className="mt-1">Explore the SALNs of public officials in the Philippines.</p>
            <p>Figures reflect declared assets, liabilities and net worth.</p>
          </div>
          <nav aria-label="Footer navigation" className="site-footer-links">
            <p className="archive-label">This site</p>
            <Link to="/">Home</Link>
            <Link to="/about">About</Link>
            <Link to="/resources">Resources</Link>
            <Link to="/design">Design</Link>
            <a href="https://bettergov.ph/" target="_blank" rel="noopener noreferrer">Built by BetterGov.ph</a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
