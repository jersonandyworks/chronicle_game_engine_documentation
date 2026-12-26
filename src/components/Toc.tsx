'use client';
import { useEffect, useState } from 'react';
import type { TocItem } from '@/lib/types';

export function Toc({ items }: { items: TocItem[] }) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    if (!items.length) return;
    const els = items.map((i) => document.getElementById(i.id)).filter(Boolean) as HTMLElement[];
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-72px 0px -70% 0px', threshold: 0 },
    );
    els.forEach((e) => obs.observe(e));
    return () => obs.disconnect();
  }, [items]);

  if (items.length < 2) return null;
  return (
    <nav className="toc-rail" aria-label="On this page">
      <h2>On this page</h2>
      <ol>
        {items.map((i) => (
          <li key={i.id} className={`lvl-${i.level}${active === i.id ? ' active' : ''}`}>
            <a href={`#${i.id}`}>
              {i.num && <span className="toc-num">{i.num}</span>}
              {i.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
