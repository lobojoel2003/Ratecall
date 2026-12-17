import type { ReactNode } from 'react';
import { href } from '../lib/router.ts';
import { Logo } from './Logo.tsx';

export function Header({ staticMode }: { staticMode: boolean }) {
  return (
    <header className="site-header">
      <div className="wrap site-header__inner">
        <a className="brand" href={href({ name: 'home' })}>
          <Logo size={30} />
          <span className="brand__name">Ratecall</span>
        </a>
        <nav aria-label="Main" className="site-nav">
          <a href={href({ name: 'cases' })}>Open cases</a>
          <a href={href({ name: 'about' })}>How it works</a>
          {staticMode && <span className="pill pill--sample">Sample data</span>}
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  const commit = __COMMIT_SHA__.slice(0, 7);
  return (
    <footer className="site-footer">
      <div className="wrap site-footer__inner">
        <p>
          Ratecall helps households take part in utility rate cases. It is not affiliated with any
          utility or regulator. Always check dates on the commission’s own docket.
        </p>
        <p className="site-footer__meta">
          <a href="https://github.com/lobojoel2003/Ratecall">Source code</a> ·{' '}
          <a href="https://github.com/lobojoel2003/Ratecall/blob/main/LICENSE">AGPL-3.0</a> ·{' '}
          <span title={`Built ${__BUILT_AT__}`}>
            v{__APP_VERSION__} · build {__BUILD_NUMBER__}
            {commit && commit !== 'local' ? ` · ${commit}` : ''}
          </span>
        </p>
      </div>
    </footer>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return (
    <main id="main" className="page" tabIndex={-1}>
      {children}
    </main>
  );
}
