import fs from 'node:fs';
import path from 'node:path';
import type { Site, Topic } from './types';

const root = path.join(process.cwd(), 'content');

let siteCache: Site | null = null;
const topicCache = new Map<string, Topic>();

export function getSite(): Site {
  if (!siteCache) siteCache = JSON.parse(fs.readFileSync(path.join(root, 'site.json'), 'utf8')) as Site;
  return siteCache;
}

export function getTopic(slug: string): Topic | null {
  const hit = topicCache.get(slug);
  if (hit) return hit;
  const file = path.join(root, 'topics', `${slug}.json`);
  if (!fs.existsSync(file)) return null;
  const topic = JSON.parse(fs.readFileSync(file, 'utf8')) as Topic;
  topicCache.set(slug, topic);
  return topic;
}

/** Lightweight nav model (no page tocs) handed to client components. */
export function getNav() {
  const site = getSite();
  return {
    kinds: site.kinds,
    categories: site.categories.map((c) => ({
      id: c.id,
      title: c.title,
      icon: c.icon,
      blurb: c.blurb,
      topics: c.topics.map((slug) => {
        const t = site.topics.find((x) => x.slug === slug)!;
        return {
          slug: t.slug,
          title: t.title,
          summary: t.summary,
          brand: t.brand,
          pages: t.pages.map((p) => ({ slug: p.slug, title: p.title, kind: p.kind })),
        };
      }),
    })),
  };
}
export type Nav = ReturnType<typeof getNav>;

export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

/** Public URL of a topic page. Single-page topics live at /docs/<topic>. */
export function pageUrl(topic: string, page?: string, single = false): string {
  return `/docs/${topic}${page && !single ? `/${page}` : ''}`;
}
