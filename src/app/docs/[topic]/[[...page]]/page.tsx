import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSite, getTopic } from '@/lib/content';
import type { Topic, TopicPage } from '@/lib/types';
import { Blocks } from '@/components/blocks/Blocks';
import { Hero } from '@/components/Hero';
import { Toc } from '@/components/Toc';

type Params = { topic: string; page?: string[] };

export function generateStaticParams(): Params[] {
  const out: Params[] = [];
  for (const t of getSite().topics) {
    out.push({ topic: t.slug, page: [] });
    if (t.pages.length > 1) for (const p of t.pages) out.push({ topic: t.slug, page: [p.slug] });
  }
  return out;
}

export const dynamicParams = false;

async function resolve(params: Promise<Params>) {
  const { topic: slug, page } = await params;
  const topic = getTopic(slug);
  if (!topic) notFound();
  const single = topic.pages.length === 1;
  const pageSlug = page?.[0];
  if (pageSlug && single) notFound();
  const current = pageSlug ? topic.pages.find((p) => p.slug === pageSlug) : single ? topic.pages[0] : null;
  if (pageSlug && !current) notFound();
  return { topic, current, single };
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { topic, current, single } = await resolve(params);
  const title = !current || single ? topic.title : `${current.title} — ${topic.title}`;
  return { title, description: topic.summary };
}

const kindLabel = (kind: string) => getSite().kinds[kind as keyof ReturnType<typeof getSite>['kinds']] ?? kind;

export default async function TopicRoute({ params }: { params: Promise<Params> }) {
  const { topic, current, single } = await resolve(params);
  const site = getSite();
  const cat = site.categories.find((c) => c.id === topic.category)!;
  const style = { ['--brand' as string]: topic.brand, ['--brand-dk' as string]: topic.brandDark } as React.CSSProperties;

  // ---- overview of a multi-page topic
  if (!current) {
    const navTopic = site.topics.find((t) => t.slug === topic.slug)!;
    return (
      <div className="topic" style={style}>
        <Hero topic={topic} categoryTitle={cat.title} title={topic.heading} lead={topic.lead} />
        <div className="content-row">
          <article className="prose">
            {topic.preface.length > 0 && <Blocks blocks={topic.preface} />}
            <h2 className="hd hd-2 plain">In this topic</h2>
            <div className="page-cards">
              {topic.pages.map((p, i) => {
                const toc = navTopic.pages.find((x) => x.slug === p.slug)?.toc.filter((t) => t.level === 2) ?? [];
                return (
                  <Link key={p.slug} href={`/docs/${topic.slug}/${p.slug}/`} className="page-card">
                    <span className="page-card-top">
                      <span className="num-badge">{i + 1}</span>
                      <span className={`kind kind-${p.kind}`}>{kindLabel(p.kind)}</span>
                    </span>
                    <strong>{p.title}</strong>
                    {p.sublabel && <span className="muted">{p.sublabel}</span>}
                    {toc.length > 0 && (
                      <span className="page-card-toc">
                        {toc.slice(0, 5).map((t) => (
                          <span key={t.id}>{t.text}</span>
                        ))}
                        {toc.length > 5 && <em>+ {toc.length - 5} more sections</em>}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
            <SourceNote topic={topic} />
          </article>
        </div>
      </div>
    );
  }

  // ---- a content page
  const idx = topic.pages.findIndex((p) => p.slug === current.slug);
  const prev = idx > 0 ? topic.pages[idx - 1] : null;
  const next = idx < topic.pages.length - 1 ? topic.pages[idx + 1] : null;
  const toc = site.topics.find((t) => t.slug === topic.slug)!.pages.find((p) => p.slug === current.slug)!.toc;

  return (
    <div className="topic" style={style}>
      {single ? (
        <Hero topic={topic} categoryTitle={cat.title} badge={kindLabel(current.kind)} title={topic.heading} lead={topic.lead} />
      ) : (
        <header className="hero hero-compact">
          <div className="hero-inner">
            <div className="crumbs">
              <Link href={`/docs/${topic.slug}/`}>{topic.title}</Link>
              <span aria-hidden>›</span>
              <span>{cat.title}</span>
            </div>
            <h1>{current.title}</h1>
            <div className="hero-badges">
              <span className="badge">{kindLabel(current.kind)}</span>
              {current.sublabel && <span className="badge">{current.sublabel}</span>}
            </div>
          </div>
        </header>
      )}

      {!single && <PageTabs topic={topic} current={current.slug} />}

      <div className="content-row">
        <article className="prose">
          {idx === 0 && topic.preface.length > 0 && <Blocks blocks={topic.preface} />}
          <Blocks blocks={current.blocks} />
          {!single && (
            <nav className="pager" aria-label="Previous and next page">
              {prev ? (
                <Link href={`/docs/${topic.slug}/${prev.slug}/`} className="pager-prev">
                  <span>← Previous</span>
                  <strong>{prev.title}</strong>
                </Link>
              ) : <span />}
              {next ? (
                <Link href={`/docs/${topic.slug}/${next.slug}/`} className="pager-next">
                  <span>Next →</span>
                  <strong>{next.title}</strong>
                </Link>
              ) : <span />}
            </nav>
          )}
          <SourceNote topic={topic} page={current} />
        </article>
        <aside className="toc-col">
          <Toc items={toc} />
        </aside>
      </div>
    </div>
  );
}

function PageTabs({ topic, current }: { topic: Topic; current: string }) {
  return (
    <nav className="tabs-bar" aria-label={`${topic.title} pages`}>
      <div className="tabs">
        {topic.pages.map((p) => (
          <Link
            key={p.slug}
            href={`/docs/${topic.slug}/${p.slug}/`}
            className={`tabbtn${p.slug === current ? ' active' : ''}`}
            aria-current={p.slug === current ? 'page' : undefined}
          >
            {p.title}
          </Link>
        ))}
      </div>
    </nav>
  );
}

function SourceNote({ topic, page }: { topic: Topic; page?: TopicPage }) {
  const sources = page ? page.sources : topic.sources;
  return (
    <footer className="source-note">
      {topic.footer && <p className="muted">{topic.footer}</p>}
      <p>
        Imported from {sources.map((s, i) => (
          <span key={s}>{i > 0 && ', '}<code>{s}</code></span>
        ))}
      </p>
    </footer>
  );
}
