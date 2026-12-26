import type { ReactNode } from 'react';
import type { Block, Cell, ListItem } from '@/lib/types';
import { guessLang, highlight } from '@/lib/highlight';
import { Html } from '../Html';
import { inlineHtml } from '@/lib/inline';
import { BASE } from '@/lib/content-base';
import { CopyButton } from './CopyButton';
import { FileTabs } from './FileTabs';
import { Shot } from './Shot';

const CALLOUT_LABEL: Record<string, string> = {
  note: 'Note',
  tip: 'Tip',
  warn: 'Heads up',
  ok: 'Good to know',
  err: 'Watch out',
};

export function Blocks({ blocks }: { blocks: Block[] }) {
  return <>{blocks.map((b, i) => <BlockView key={i} block={b} />)}</>;
}

function Code({ block }: { block: Extract<Block, { type: 'code' }> }) {
  const lines = block.text.split('\n').length;
  const lang = block.lang ?? (block.filename && /\.(c|h)(pp|c|xx)?$/.test(block.filename) ? 'cpp' : guessLang(block.text));
  const html = highlight(block.text, lang);
  const start = block.startLine;
  const gutter = start ? Array.from({ length: lines }, (_, i) => start + i).join('\n') : null;
  const copyText = lang === 'bash' || !lang ? block.text.replace(/^\$ /gm, '') : block.text;
  return (
    <figure className={`code${block.filename ? ' has-file' : ''}`} id={block.id}>
      <figcaption className="code-bar">
        {block.filename && <span className="code-file">{block.filename}</span>}
        {block.fileNote && <span className="code-note">{block.fileNote}</span>}
        <span className="code-spacer" />
        {lang && lang !== 'text' && <span className="code-lang">{lang}</span>}
        <CopyButton text={copyText} />
      </figcaption>
      <div className="code-body">
        {gutter && <pre className="code-gutter" aria-hidden="true">{gutter}</pre>}
        <pre className="hljs">
          <code dangerouslySetInnerHTML={{ __html: html }} />
        </pre>
      </div>
    </figure>
  );
}

function CellView({ cell, as }: { cell: Cell; as: 'th' | 'td' }) {
  const Tag = as;
  const props = { className: cell.cls, colSpan: cell.colspan, rowSpan: cell.rowspan };
  if (cell.blocks) return <Tag {...props}><Blocks blocks={cell.blocks} /></Tag>;
  return <Tag {...props} dangerouslySetInnerHTML={{ __html: inlineHtml(cell.html ?? '') }} />;
}

function ItemView({ item }: { item: ListItem }) {
  return (
    <li>
      {item.html && <Html html={item.html} />}
      {item.blocks && <Blocks blocks={item.blocks} />}
    </li>
  );
}

function BlockView({ block: b }: { block: Block }): ReactNode {
  switch (b.type) {
    case 'heading': {
      const Tag = (`h${b.level}`) as 'h2' | 'h3' | 'h4';
      return (
        <Tag id={b.id} className={`hd hd-${b.level}${b.meta ? ' hunk' : ''}`}>
          {b.num && <span className="step">{b.num}</span>}
          <Html html={b.html} className="hd-text" />
          {b.meta && <span className="lnr">{b.meta}</span>}
          <a className="anchor" href={`#${b.id}`} aria-label="Link to this section">#</a>
        </Tag>
      );
    }
    case 'p':
      return <Html as="p" html={b.html} id={b.id} className={b.variant ? `p-${b.variant}` : undefined} />;
    case 'stephead':
      return <Html as="div" html={b.html} className="stephead" />;
    case 'list': {
      const Tag = b.ordered ? 'ol' : 'ul';
      return (
        <Tag id={b.id} className={b.variant ? `list-${b.variant}` : undefined}>
          {b.items.map((it, i) => <ItemView key={i} item={it} />)}
        </Tag>
      );
    }
    case 'code':
      return <Code block={b} />;
    case 'table':
      return (
        <div className="table-wrap" id={b.id}>
          <table className={`tbl tbl-${b.variant}`}>
            {b.head.length > 0 && (
              <thead>
                {b.head.map((r, i) => (
                  <tr key={i}>{r.map((c, j) => <CellView key={j} cell={c} as="th" />)}</tr>
                ))}
              </thead>
            )}
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i}>{r.map((c, j) => <CellView key={j} cell={c} as={c.th ? 'th' : 'td'} />)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'callout':
      if (b.variant === 'details') {
        return (
          <details className="callout callout-note details" id={b.id}>
            <summary dangerouslySetInnerHTML={{ __html: inlineHtml(b.title ?? 'Details') }} />
            <Blocks blocks={b.blocks} />
          </details>
        );
      }
      return (
        <aside className={`callout callout-${b.kind}${b.variant ? ` callout-${b.variant}` : ''}`} id={b.id}>
          {b.title && <Html as="span" html={b.title} className="callout-title" />}
          <Blocks blocks={b.blocks} />
        </aside>
      );
    case 'diagram':
      return (
        <pre className={`diagram diagram-${b.variant ?? 'diagram'}`} id={b.id}>
          <code dangerouslySetInnerHTML={{ __html: b.html }} />
        </pre>
      );
    case 'card':
      return (
        <section className={`card card-${b.variant}`} id={b.id}>
          <Blocks blocks={b.blocks} />
        </section>
      );
    case 'filetabs':
      return (
        <FileTabs
          tabs={b.tabs.map((t) => ({
            id: t.id,
            label: t.label,
            tag: t.tag,
            content: <Blocks blocks={t.blocks} />,
          }))}
        />
      );
    case 'image':
      return <Shot id={b.id} src={`${BASE}${b.src}`} alt={b.alt} caption={b.caption} width={b.width} height={b.height} />;
    case 'hr':
      return <hr />;
    default:
      return null;
  }
}
