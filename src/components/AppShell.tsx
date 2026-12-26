'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { SearchDialog } from './Search';
import { ThemeToggle } from './ThemeToggle';

export function AppShell({ children }: { children: React.ReactNode }) {
  const [navOpen, setNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname();
  const closeNav = useCallback(() => setNavOpen(false), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // keep in-page navigation client-side for links inside the rendered docs
  useEffect(() => setNavOpen(false), [pathname]);

  return (
    <>
      <header className="topbar">
        <button className="icon-btn menu-btn" aria-label="Toggle navigation" onClick={() => setNavOpen((o) => !o)}>
          ☰
        </button>
        <Link href="/" className="brand-link">
          <span className="logo" aria-hidden>◈</span>
          <span>raylib game dev <b>docs</b></span>
        </Link>
        <button className="search-trigger" onClick={() => setSearchOpen(true)} aria-label="Search the documentation">
          <span aria-hidden>🔎</span>
          <span className="search-trigger-label">Search the docs…</span>
          <kbd>/</kbd>
        </button>
        <ThemeToggle />
      </header>
      <div className="shell">
        <Sidebar open={navOpen} onNavigate={closeNav} />
        {navOpen && <div className="scrim" onClick={closeNav} />}
        <div className="main-col">{children}</div>
      </div>
      <SearchDialog open={searchOpen} onClose={closeSearch} />
    </>
  );
}
