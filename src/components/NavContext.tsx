'use client';
import { createContext, useContext } from 'react';
import type { Nav } from '@/lib/content';

const NavCtx = createContext<Nav | null>(null);

export function NavProvider({ nav, children }: { nav: Nav; children: React.ReactNode }) {
  return <NavCtx.Provider value={nav}>{children}</NavCtx.Provider>;
}

export function useNav(): Nav {
  const v = useContext(NavCtx);
  if (!v) throw new Error('NavProvider missing');
  return v;
}

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';

/** Resolve a search hit / link target to a site URL. */
export function useHref() {
  const nav = useNav();
  const single = new Map<string, boolean>();
  for (const c of nav.categories) for (const t of c.topics) single.set(t.slug, t.pages.length === 1);
  return (topic: string, page: string, anchor?: string) => {
    const isSingle = single.get(topic);
    const path = `/docs/${topic}${page && !isSingle ? `/${page}` : ''}/`;
    return `${path}${anchor ? `#${anchor}` : ''}`;
  };
}
