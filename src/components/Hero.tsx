import { Html } from './Html';
import type { Topic } from '@/lib/types';

export function Hero({
  topic,
  categoryTitle,
  badge,
  title,
  lead,
}: {
  topic: Pick<Topic, 'brand' | 'brandDark' | 'badges'>;
  categoryTitle: string;
  badge?: string;
  title: string;
  lead?: string;
}) {
  return (
    <header className="hero">
      <div className="hero-inner">
        <div className="hero-badges">
          <span className="badge">{categoryTitle}</span>
          {badge && <span className="badge">{badge}</span>}
          {topic.badges.map((b) => (
            <span key={b} className="badge">{b}</span>
          ))}
        </div>
        <Html as="h1" html={title} />
        {lead && <Html as="p" html={lead} className="hero-lead" />}
      </div>
    </header>
  );
}
