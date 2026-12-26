'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useNav } from './NavContext';

export function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const nav = useNav();
  const pathname = usePathname() || '/';
  const m = /^\/docs\/([^/]+)(?:\/([^/]+))?/.exec(pathname);
  const curTopic = m?.[1];
  const curPage = m?.[2];

  const curCategory = nav.categories.find((c) => c.topics.some((t) => t.slug === curTopic))?.id;
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (curCategory) setCollapsed((s) => ({ ...s, [curCategory]: false }));
  }, [curCategory]);

  return (
    <aside className={`sidebar${open ? ' open' : ''}`} aria-label="Documentation navigation">
      <nav>
        <Link href="/" className={`side-home${pathname === '/' ? ' current' : ''}`} onClick={onNavigate}>
          Home
        </Link>
        {nav.categories.map((c) => {
          const isCollapsed = collapsed[c.id];
          return (
            <section key={c.id} className="side-cat">
              <button
                className="side-cat-title"
                aria-expanded={!isCollapsed}
                onClick={() => setCollapsed((s) => ({ ...s, [c.id]: !s[c.id] }))}
              >
                <span aria-hidden>{c.icon}</span> {c.title}
                <span className="chev" aria-hidden>{isCollapsed ? '▸' : '▾'}</span>
              </button>
              {!isCollapsed && (
                <ul>
                  {c.topics.map((t) => {
                    const active = t.slug === curTopic;
                    const single = t.pages.length === 1;
                    return (
                      <li key={t.slug}>
                        <Link
                          href={`/docs/${t.slug}/`}
                          className={`side-topic${active && !curPage ? ' current' : ''}${active ? ' in' : ''}`}
                          style={{ ['--topic-brand' as string]: t.brand }}
                          onClick={onNavigate}
                        >
                          {t.title}
                        </Link>
                        {active && !single && (
                          <ul className="side-pages">
                            {t.pages.map((p) => (
                              <li key={p.slug}>
                                <Link
                                  href={`/docs/${t.slug}/${p.slug}/`}
                                  className={`side-page${curPage === p.slug ? ' current' : ''}`}
                                  onClick={onNavigate}
                                >
                                  {p.title}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </nav>
    </aside>
  );
}
