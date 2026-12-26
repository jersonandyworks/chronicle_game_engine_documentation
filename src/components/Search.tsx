'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import MiniSearch from 'minisearch';
import type { SearchEntry } from '@/lib/types';
import { BASE_PATH, useHref, useNav } from './NavContext';

let indexPromise: Promise<{ ms: MiniSearch<SearchEntry>; count: number }> | null = null;

function loadIndex() {
  if (!indexPromise) {
    indexPromise = fetch(`${BASE_PATH}/search-index.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`search index: ${r.status}`);
        return r.json() as Promise<SearchEntry[]>;
      })
      .then((entries) => {
        const ms = new MiniSearch<SearchEntry>({
          fields: ['heading', 'pageTitle', 'topicTitle', 'text', 'symbols'],
          storeFields: ['topic', 'topicTitle', 'category', 'page', 'pageTitle', 'kind', 'heading', 'anchor', 'text'],
          searchOptions: {
            boost: { heading: 4, pageTitle: 2, topicTitle: 2.5, symbols: 1.5 },
            prefix: true,
            fuzzy: 0.15,
            combineWith: 'AND',
          },
        });
        ms.addAll(entries);
        return { ms, count: entries.length };
      });
    indexPromise.catch(() => {
      indexPromise = null;
    });
  }
  return indexPromise;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function markup(text: string, terms: string[]) {
  if (!terms.length) return esc(text);
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'ig');
  return text
    .split(re)
    .map((part, i) => (i % 2 ? `<mark>${esc(part)}</mark>` : esc(part)))
    .join('');
}

function snippet(text: string, terms: string[]) {
  const lower = text.toLowerCase();
  let at = -1;
  for (const t of terms) {
    const i = lower.indexOf(t.toLowerCase());
    if (i !== -1 && (at === -1 || i < at)) at = i;
  }
  if (at === -1) return text.slice(0, 170);
  const start = Math.max(0, at - 50);
  return (start > 0 ? '…' : '') + text.slice(start, start + 190) + (start + 190 < text.length ? '…' : '');
}

type Hit = SearchEntry & { score: number; terms: string[] };

export function SearchPanel({
  initialQuery = '',
  autoFocus = false,
  onNavigate,
  onQueryChange,
}: {
  initialQuery?: string;
  autoFocus?: boolean;
  onNavigate?: () => void;
  onQueryChange?: (q: string) => void;
}) {
  const nav = useNav();
  const hrefFor = useHref();
  const [query, setQuery] = useState(initialQuery);
  const [cats, setCats] = useState<string[]>([]);
  const [kind, setKind] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [index, setIndex] = useState<MiniSearch<SearchEntry> | null>(null);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    loadIndex()
      .then(({ ms }) => {
        if (live) {
          setIndex(ms);
          setState('ready');
        }
      })
      .catch(() => live && setState('error'));
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  const all: Hit[] = useMemo(() => {
    if (!index || !query.trim()) return [];
    return index.search(query.trim()).slice(0, 300) as unknown as Hit[];
  }, [index, query]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const h of all) c[h.category] = (c[h.category] || 0) + 1;
    return c;
  }, [all]);

  const hits = useMemo(
    () => all.filter((h) => (!cats.length || cats.includes(h.category)) && (!kind || h.kind === kind)),
    [all, cats, kind],
  );
  useEffect(() => setActive(0), [query, cats, kind]);

  const catTitle = Object.fromEntries(nav.categories.map((c) => [c.id, c.title]));
  const terms = useMemo(() => {
    const t = new Set<string>();
    for (const h of all.slice(0, 20)) for (const x of h.terms || []) t.add(x);
    return [...t];
  }, [all]);

  const toggleCat = (id: string) => setCats((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const shown = hits.slice(0, 60);

  const open = (h: Hit) => {
    onNavigate?.();
    window.location.href = `${BASE_PATH}${hrefFor(h.topic, h.page, h.anchor)}`;
  };

  return (
    <div className="search-panel">
      <div className="search-input-row">
        <input
          ref={inputRef}
          type="search"
          value={query}
          placeholder="Search the docs — try “doAction”, “shake”, “--add-rigidbody”…"
          aria-label="Search the documentation"
          onChange={(e) => {
            setQuery(e.target.value);
            onQueryChange?.(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, shown.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === 'Enter' && shown[active]) {
              open(shown[active]);
            }
          }}
        />
      </div>

      <div className="filters" role="group" aria-label="Filter by category">
        <button className={`chip${cats.length === 0 ? ' on' : ''}`} onClick={() => setCats([])}>
          All categories
        </button>
        {nav.categories.map((c) => (
          <button
            key={c.id}
            className={`chip${cats.includes(c.id) ? ' on' : ''}`}
            aria-pressed={cats.includes(c.id)}
            onClick={() => toggleCat(c.id)}
          >
            <span aria-hidden>{c.icon}</span> {c.title}
            {query.trim() && <span className="chip-count">{counts[c.id] || 0}</span>}
          </button>
        ))}
        <label className="kind-select">
          <span>Type</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Any</option>
            {Object.entries(nav.kinds).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="results" aria-live="polite">
        {state === 'loading' && <p className="muted">Loading search index…</p>}
        {state === 'error' && <p className="muted">Could not load the search index. Run <code>npm run import</code> and rebuild.</p>}
        {state === 'ready' && !query.trim() && (
          <p className="muted">Type to search {nav.categories.reduce((n, c) => n + c.topics.length, 0)} topics. Filter by category or page type above.</p>
        )}
        {state === 'ready' && query.trim() && (
          <p className="muted result-count">
            {hits.length} result{hits.length === 1 ? '' : 's'}
            {hits.length > shown.length ? ` (showing first ${shown.length})` : ''}
          </p>
        )}
        <ul>
          {shown.map((h, i) => (
            <li key={h.id} className={i === active ? 'active' : ''}>
              <a
                href={`${BASE_PATH}${hrefFor(h.topic, h.page, h.anchor)}`}
                onClick={() => onNavigate?.()}
                onMouseEnter={() => setActive(i)}
              >
                <span className="res-path">
                  <span className="res-cat">{catTitle[h.category]}</span>
                  {h.topicTitle}
                  {h.page && h.pageTitle !== h.heading && <> › {h.pageTitle}</>}
                </span>
                <span
                  className="res-title"
                  dangerouslySetInnerHTML={{ __html: markup(h.heading || h.pageTitle, h.terms || []) }}
                />
                <span
                  className="res-snippet"
                  dangerouslySetInnerHTML={{ __html: markup(snippet(h.text, h.terms || terms), h.terms || terms) }}
                />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Search">
        <SearchPanel autoFocus onNavigate={onClose} />
        <div className="dialog-foot">
          <span><kbd>↑</kbd> <kbd>↓</kbd> to move</span>
          <span><kbd>Enter</kbd> to open</span>
          <span><kbd>Esc</kbd> to close</span>
        </div>
      </div>
    </div>
  );
}
