import Link from 'next/link';
import { getSite } from '@/lib/content';
import { HomeSearch } from '@/components/HomeSearch';

export default function Home() {
  const site = getSite();
  const pageCount = site.topics.reduce((n, t) => n + t.pages.length, 0);
  const bySlug = Object.fromEntries(site.topics.map((t) => [t.slug, t]));
  const quick = [
    { href: '/docs/raylib-setup/', label: 'Set up the rl build command' },
    { href: '/docs/scaffold/', label: 'Create a project with scaffold.sh' },
    { href: '/docs/editor-install/', label: 'Install the 2D editor' },
    { href: '/docs/camera/tutorial/', label: 'Make the camera follow the player' },
    { href: '/docs/animation/tutorial/', label: 'Drive sprite animation states' },
    { href: '/docs/scene-helpers/', label: 'Browse every scene helper' },
  ];

  return (
    <div className="topic home" style={{ ['--brand' as string]: '#2f7fa8', ['--brand-dk' as string]: '#1d5675' } as React.CSSProperties}>
      <header className="hero">
        <div className="hero-inner">
          <div className="hero-badges">
            <span className="badge">C++ · raylib 6</span>
            <span className="badge">{site.topics.length} topics</span>
            <span className="badge">{pageCount} pages</span>
          </div>
          <h1>Build 2D games with the raylib engine &amp; editor</h1>
          <p className="hero-lead">
            One place for everything: install the toolchain, generate projects with <code>scaffold.sh</code>, attach
            physics and enemy brains, then script scenes with the editor&apos;s runtime helpers — cameras, sound,
            particles, lights, tiles, roads and animation.
          </p>
        </div>
      </header>

      <div className="content-row home-body">
        <div className="prose wide">
          <HomeSearch />

          <h2 className="hd hd-2 plain">Start here</h2>
          <ul className="quick-links">
            {quick.map((q) => (
              <li key={q.href}>
                <Link href={q.href}>{q.label} →</Link>
              </li>
            ))}
          </ul>

          {site.categories.map((c) => (
            <section key={c.id} className="home-cat">
              <h2 className="hd hd-2 plain">
                <span aria-hidden>{c.icon}</span> {c.title}
              </h2>
              <p className="muted">{c.blurb}</p>
              <div className="topic-grid">
                {c.topics.map((slug) => {
                  const t = bySlug[slug];
                  const kinds = [...new Set(t.pages.map((p) => p.kind))];
                  return (
                    <Link
                      key={slug}
                      href={`/docs/${slug}/`}
                      className="topic-card"
                      style={{ ['--card-brand' as string]: t.brand } as React.CSSProperties}
                    >
                      <strong>{t.title}</strong>
                      <span className="muted">{t.summary}</span>
                      <span className="topic-card-foot">
                        {kinds.map((k) => (
                          <span key={k} className={`kind kind-${k}`}>{site.kinds[k]}</span>
                        ))}
                        <span className="pages-n">{t.pages.length} page{t.pages.length === 1 ? '' : 's'}</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
