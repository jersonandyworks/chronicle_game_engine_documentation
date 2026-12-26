'use client';
import { useState, type ReactNode } from 'react';

export type FileTab = { id: string; label: string; tag?: string; content: ReactNode };

/** The "NEW / EDIT" file tab strip used by the build-it-yourself pages. */
export function FileTabs({ tabs }: { tabs: FileTab[] }) {
  const [active, setActive] = useState(0);
  return (
    <div className="ftabs-wrap">
      <div className="ftabs" role="tablist">
        {tabs.map((t, i) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={i === active}
            className={`ftab${i === active ? ' on' : ''}`}
            onClick={() => setActive(i)}
          >
            {t.tag && <span className={`ftag ftag-${t.tag.toLowerCase()}`}>{t.tag}</span>}
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t, i) => (
        <div key={t.id} role="tabpanel" className="fpane" hidden={i !== active}>
          {t.content}
        </div>
      ))}
    </div>
  );
}
