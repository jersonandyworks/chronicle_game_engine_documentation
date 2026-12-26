// HTML -> block-AST converter.
//
// The source docs are hand-authored (LLM-written) standalone HTML pages with a handful
// of recurring design elements (hero header, callout boxes, numbered step badges,
// code blocks with a filename bar, API tables, tab bars, file tabs ...). This module
// maps every one of those onto a small, typed block vocabulary (see src/lib/types.ts)
// that the React renderer knows how to draw. Nothing here is page-specific.
import * as cheerio from 'cheerio';

const INLINE_TAGS = new Set([
  'span', 'code', 'strong', 'b', 'em', 'i', 'a', 'kbd', 'br', 'sub', 'sup', 'mark',
  'small', 'abbr', 'wbr', 'u', 's', 'var', 'cite', 'del', 'ins', 'tt', 'img',
]);
const DROP_TAGS = new Set(['script', 'style', 'link', 'meta', 'title', 'noscript', 'head']);
const CALLOUT_KINDS = ['warn', 'tip', 'note', 'ok', 'err', 'bug', 'bad'];
const CARD_CLASSES = { guide: 'guide', stepcard: 'step', recipe: 'recipe', 'mechanic-card': 'mechanic' };
// span classes we keep (prefixed "s-" in the output so the stylesheet owns them)
const SPAN_CLASSES = new Set([
  'pill', 'path', 'sw', 'tag', 'tagnew', 'tagedit', 'tagex', 'new', 'prompt', 'cmt', 'dir',
  'file', 'badge', 'kbd', 'sub',
]);

export function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ---------------------------------------------------------------- inline

export function inline($, nodes) {
  let out = '';
  for (const n of nodes) {
    if (n.type === 'text') { out += escapeHtml(n.data); continue; }
    if (n.type !== 'tag') continue;
    const tag = n.tagName;
    if (DROP_TAGS.has(tag)) continue;
    const kids = () => inline($, n.children || []);
    switch (tag) {
      case 'br': out += '<br>'; break;
      case 'wbr': break;
      case 'b': case 'strong': out += `<strong>${kids()}</strong>`; break;
      case 'i': case 'em': case 'cite': case 'var': out += `<em>${kids()}</em>`; break;
      case 'code': case 'tt': out += `<code>${kids()}</code>`; break;
      case 'kbd': out += `<kbd>${kids()}</kbd>`; break;
      case 'sub': case 'sup': case 'mark': case 'u': case 's': case 'small':
        out += `<${tag}>${kids()}</${tag}>`; break;
      case 'a': {
        const href = n.attribs.href;
        out += href ? `<a href="${escapeHtml(href)}">${kids()}</a>` : kids();
        break;
      }
      case 'span': {
        const cls = (n.attribs.class || '').split(/\s+/).filter((c) => SPAN_CLASSES.has(c));
        if (cls.includes('ln') ) break;
        if (cls.length) {
          let style = '';
          if (cls.includes('sw')) {
            const m = /background\s*:\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|[a-zA-Z]+)/.exec(n.attribs.style || '');
            if (m) style = ` style="background:${escapeHtml(m[1])}"`;
          }
          out += `<span class="${cls.map((c) => 's-' + c).join(' ')}"${style}>${kids()}</span>`;
        } else out += kids();
        break;
      }
      default:
        out += kids();
    }
  }
  return out;
}

export function textOf($, el) {
  return $(el).text().replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------- blocks

function classes(el) {
  return (el.attribs?.class || '').split(/\s+/).filter(Boolean);
}
function withId(el, block) {
  if (el.attribs?.id && !block.id) block.id = el.attribs.id;
  return block;
}

const isInlineNode = (n) => n.type === 'tag' && INLINE_TAGS.has(n.tagName);

export function convertNodes($, nodes, ctx) {
  const out = [];
  let run = [];
  const flush = () => {
    if (!run.length) return;
    const html = inline($, run).trim();
    if (html) out.push({ type: 'p', html });
    run = [];
  };
  for (const n of nodes) {
    if (n.type === 'text') { run.push(n); continue; }
    if (n.type !== 'tag') continue;
    if (isInlineNode(n)) { run.push(n); continue; }
    flush();
    out.push(...convertElement($, n, ctx));
  }
  flush();
  return out;
}

function nextTagSibling(el) {
  let n = el.next;
  while (n && n.type !== 'tag') n = n.next;
  return n;
}

function convertPre($, el) {
  const $el = $(el);
  const fnEl = $el.children('span.filename').first();
  let filename;
  let fileNote;
  if (fnEl.length) {
    const b = fnEl.find('b').first();
    if (b.length) {
      filename = b.text().trim();
      const rest = fnEl.clone();
      rest.find('b').remove();
      fileNote = rest.text().replace(/^[\s—–-]+/, '').replace(/\s+/g, ' ').trim() || undefined;
    } else {
      const t = fnEl.text().replace(/\s+/g, ' ').trim();
      const i = t.indexOf(' — ');
      if (i > 0) { filename = t.slice(0, i); fileNote = t.slice(i + 3); } else filename = t;
    }
    fnEl.remove();
  }
  const code = $el.children('code').first();
  const holder = code.length ? code : $el;
  let lang;
  const lc = classes(holder[0]).find((c) => c.startsWith('language-'));
  if (lc) lang = lc.slice(9);
  let startLine;
  const lns = holder.find('span.ln');
  if (lns.length) {
    const n = parseInt(lns.first().text().trim(), 10);
    if (Number.isFinite(n)) startLine = n;
    lns.remove();
  }
  let text = holder.text().replace(/\r/g, '');
  text = text.replace(/^\n+/, '').replace(/\s+$/, '');
  return withId(el, { type: 'code', lang, filename, fileNote, startLine, text });
}

function convertTable($, el, ctx) {
  const $el = $(el);
  const rows = [];
  $el.find('tr').each((_, tr) => {
    // skip rows that belong to a nested table
    if ($(tr).closest('table')[0] !== el) return;
    const cells = [];
    $(tr).children('th,td').each((_, c) => {
      const cls = classes(c);
      const blocks = convertNodes($, c.children || [], ctx);
      const cell = { th: c.tagName === 'th' };
      if (blocks.length === 1 && blocks[0].type === 'p') cell.html = blocks[0].html;
      else if (blocks.length) cell.blocks = blocks;
      else cell.html = '';
      const keep = cls.filter((k) => ['n', 'k', 'path'].includes(k));
      if (keep.length) cell.cls = keep.join(' ');
      if (c.attribs.colspan) cell.colspan = +c.attribs.colspan;
      if (c.attribs.rowspan) cell.rowspan = +c.attribs.rowspan;
      cells.push(cell);
    });
    if (cells.length) rows.push(cells);
  });
  const headCount = rows.findIndex((r) => !r.every((c) => c.th));
  const nHead = headCount === -1 ? 0 : headCount;
  const table = {
    type: 'table',
    head: rows.slice(0, nHead),
    rows: rows.slice(nHead),
    variant: classes(el).includes('flow') ? 'flow' : 'api',
  };
  return withId(el, table);
}

function convertList($, el, ctx) {
  const ordered = el.tagName === 'ol';
  const items = [];
  $(el).children('li').each((_, li) => {
    const blocks = convertNodes($, li.children || [], ctx);
    const item = {};
    if (blocks[0]?.type === 'p' && !blocks[0].id) item.html = blocks.shift().html;
    if (blocks.length) item.blocks = blocks;
    if (item.html || item.blocks) items.push(item);
  });
  const cls = classes(el);
  const variant = cls.includes('explain') ? 'explain' : cls.includes('lines') ? 'lines' : undefined;
  return withId(el, { type: 'list', ordered, items, variant });
}

function convertCallout($, el, ctx, kind, variant) {
  const $el = $(el);
  let title;
  const first = $el.children().first();
  if (first.length && first[0].tagName === 'span' && classes(first[0]).includes('tag')) {
    title = inline($, first[0].children).trim();
    first.remove();
  }
  const blocks = convertNodes($, el.children || [], ctx);
  return withId(el, { type: 'callout', kind, variant, title, blocks });
}

function convertElement($, el, ctx) {
  const tag = el.tagName;
  if (DROP_TAGS.has(tag)) return [];
  const cls = classes(el);

  switch (tag) {
    case 'h1': return [];
    case 'h2': case 'h3': case 'h4': case 'h5': case 'h6': {
      const $el = $(el);
      let num;
      const stepSpan = $el.children('span.step, span.num, span.fstep').first();
      if (stepSpan.length) { num = stepSpan.text().trim(); stepSpan.remove(); }
      let meta;
      const lnr = $el.children('span.lnr').first();
      if (lnr.length) { meta = lnr.text().trim(); lnr.remove(); }
      const html = inline($, el.children).trim();
      if (!html) return [];
      return [withId(el, { type: 'heading', level: Math.min(+tag[1], 4), num, meta, html })];
    }
    case 'p': {
      if (cls.includes('footer') || cls.includes('kicker')) return [];
      const html = inline($, el.children).trim();
      if (!html) return [];
      let variant;
      if (cls.includes('lead')) variant = 'lead';
      else if (cls.includes('sub') || cls.includes('fmeta')) variant = 'meta';
      else if (cls.includes('fnote')) variant = 'note';
      return [withId(el, { type: 'p', html, variant })];
    }
    case 'ul': case 'ol': return [convertList($, el, ctx)];
    case 'pre': return [convertPre($, el)];
    case 'table': return [convertTable($, el, ctx)];
    case 'hr': return [{ type: 'hr' }];
    case 'blockquote': return [withId(el, { type: 'callout', kind: 'note', blocks: convertNodes($, el.children, ctx) })];
    case 'details': {
      const sum = $(el).children('summary').first();
      const title = sum.length ? inline($, sum[0].children).trim() : 'Details';
      sum.remove();
      return [{ type: 'callout', kind: 'note', variant: 'details', title, blocks: convertNodes($, el.children, ctx) }];
    }
    case 'dl': {
      // definition list -> list items "<strong>term</strong> - desc"
      const items = [];
      let term = '';
      for (const c of el.children) {
        if (c.type !== 'tag') continue;
        if (c.tagName === 'dt') term = inline($, c.children);
        else if (c.tagName === 'dd') items.push({ html: `<strong>${term}</strong> — ${inline($, c.children)}` });
      }
      return [{ type: 'list', ordered: false, items }];
    }
    case 'header': case 'footer': case 'nav': {
      if (tag === 'footer') { ctx.footer = ctx.footer || textOf($, el); return []; }
      if (cls.includes('toc')) return [];
      return convertNodes($, el.children, ctx);
    }
    case 'button': return [];
    default: break;
  }

  // ---- div / section / container-ish elements
  if (cls.includes('toc') || cls.includes('tabs') || cls.includes('phasenav') || cls.includes('page-break') ||
      cls.includes('badges') || cls.includes('subtitle') || cls.includes('ftabs')) {
    if (cls.includes('ftabs')) return convertFileTabs($, el, ctx);
    return [];
  }
  if (cls.includes('fpanes')) return []; // consumed by ftabs
  if (cls.includes('step') && !cls.includes('stepcard')) {
    const blocks = convertNodes($, el.children, ctx);
    if (blocks.length === 1 && blocks[0].type === 'p') return [{ type: 'stephead', html: blocks[0].html }];
    return [{ type: 'card', variant: 'step', blocks }];
  }
  const kind = CALLOUT_KINDS.find((k) => cls.includes(k));
  if (kind && (cls.includes('box') || cls.includes('callout') || ['note', 'tip', 'warn', 'ok', 'err', 'bug', 'bad'].includes(kind))) {
    const variant = kind === 'bug' ? 'bug' : kind === 'bad' ? 'bad' : undefined;
    const norm = kind === 'bug' || kind === 'bad' ? 'err' : kind;
    return [convertCallout($, el, ctx, norm, variant)];
  }
  if (cls.includes('callout') || cls.includes('box')) return [convertCallout($, el, ctx, 'note')];
  if (cls.includes('diagram') || cls.includes('tree') || cls.includes('flow')) {
    const pre = $(el).children('pre').first();
    const src = pre.length ? pre[0].children : el.children;
    const rich = $(el).find('span').length > 0;
    let node = src;
    if (pre.length && pre.children('code').length) node = pre.children('code')[0].children;
    const html = rich ? inline($, node) : escapeHtml($(pre.length ? pre : el).text());
    return [withId(el, { type: 'diagram', html: html.replace(/^\n+/, '').replace(/\s+$/, ''), variant: cls.includes('tree') ? 'tree' : cls.includes('flow') ? 'flow' : 'diagram' })];
  }
  if (cls.includes('mechanic-title')) {
    return [{ type: 'heading', level: 3, html: inline($, el.children).trim() }];
  }
  if (cls.includes('pipeline-box')) {
    return [{ type: 'diagram', html: inline($, el.children).trim(), variant: 'pipeline' }];
  }
  const cardKey = Object.keys(CARD_CLASSES).find((k) => cls.includes(k));
  if (cardKey) {
    return [withId(el, { type: 'card', variant: CARD_CLASSES[cardKey], blocks: convertNodes($, el.children, ctx) })];
  }
  if (cls.includes('tabpanel') || cls.includes('phase') || cls.includes('fpane')) {
    return convertNodes($, el.children, ctx);
  }
  const known = ['wrap', 'container', 'inner', 'content', 'on', 'active', 'hero', 'lead'];
  const unknown = cls.filter((c) => !known.includes(c));
  if (unknown.length) (ctx.unknown ||= new Set()).add(`${tag}.${unknown.join('.')}`);
  return convertNodes($, el.children, ctx);
}

function convertFileTabs($, el, ctx) {
  const panes = nextTagSibling(el);
  const paneMap = {};
  if (panes && classes(panes).includes('fpanes')) {
    $(panes).children('div.fpane').each((_, p) => { paneMap[p.attribs.id] = p; });
  }
  const tabs = [];
  $(el).children('button.ftab').each((_, b) => {
    const $b = $(b);
    let tag;
    const t = $b.children('span[class^="tag"]').first();
    if (t.length) { tag = t.text().trim(); t.remove(); }
    const id = b.attribs['data-pane'];
    const pane = paneMap[id];
    tabs.push({ id, label: $b.text().trim(), tag, blocks: pane ? convertNodes($, pane.children, ctx) : [] });
  });
  return [{ type: 'filetabs', tabs }];
}

// ---------------------------------------------------------------- document

function brandFrom(styleText) {
  const get = (re) => { const m = re.exec(styleText); return m ? m[1] : undefined; };
  const brand = get(/--brand\s*:\s*(#[0-9a-fA-F]{3,8})/) || get(/--accent\s*:\s*(#[0-9a-fA-F]{3,8})/);
  const dark = get(/--brand-dk\s*:\s*(#[0-9a-fA-F]{3,8})/);
  return { brand, brandDark: dark };
}

/**
 * Parse one standalone HTML document into
 *  { title, kicker, badges, lead, brand, brandDark, preface, pages: [{id,label,sublabel,blocks}], footer, unknown }
 */
export function parseDoc(html) {
  const $ = cheerio.load(html);
  const ctx = {};
  const styleText = $('style').text();
  const colors = brandFrom(styleText);
  $('script, style, link, meta, noscript').remove();

  const doc = { ...colors, badges: [], preface: [], pages: [] };
  doc.title = textOf($, $('title').first()) || textOf($, $('h1').first());
  const h1 = $('h1').first();
  doc.heading = h1.length ? inline($, h1[0].children).trim() : undefined;

  // ---- hero
  const hero = $('header').first();
  const heroRoot = hero.length ? hero : null;
  const q = (sel) => (heroRoot ? heroRoot.find(sel) : $(sel));
  const badge = q('.badge, .kicker').first();
  if (heroRoot) {
    heroRoot.find('.badge, .kicker').each((_, b) => { const t = textOf($, b); if (t) doc.badges.push(t); });
    const lead = heroRoot.find('p').filter((_, p) => !classes(p).includes('kicker')).first();
    if (lead.length) doc.lead = inline($, lead[0].children).trim();
    const subtitle = heroRoot.find('.subtitle').first();
    if (!doc.lead && subtitle.length) doc.lead = inline($, subtitle[0].children).trim();
  } else {
    const sub = $('p.sub').first();
    if (sub.length) { doc.lead = inline($, sub[0].children).trim(); sub.remove(); }
  }
  void badge;
  heroRoot?.remove();
  $('.badges').remove();

  const body = $('body').first();
  // find content root
  const panels = $('div.tabpanel, div.phase[id]');
  if (panels.length) {
    const parent = panels.first().parent();
    const pageEls = [];
    let btns = $('button.tabbtn[data-tab]');
    const labels = {};
    if (btns.length) {
      btns.each((_, b) => { labels[b.attribs['data-tab']] = { label: textOf($, b) }; });
    } else {
      btns = $('button.pnav[data-phase]');
      btns.each((_, b) => {
        const $b = $(b);
        const sub = $b.children('span.sub').first();
        const subText = sub.length ? textOf($, sub) : undefined;
        sub.remove();
        labels[b.attribs['data-phase']] = { label: textOf($, b), sublabel: subText };
      });
    }
    // preface = everything in parent before the first panel (minus tab bars)
    const kids = parent[0].children;
    const firstPanelIdx = kids.findIndex((k) => k.type === 'tag' && panels.toArray().includes(k));
    const before = kids.slice(0, Math.max(firstPanelIdx, 0));
    doc.preface = convertNodes($, before, ctx);
    panels.each((_, p) => pageEls.push(p));
    for (const p of pageEls) {
      const meta = labels[p.attribs.id] || { label: p.attribs.id };
      doc.pages.push({
        id: p.attribs.id,
        label: meta.label,
        sublabel: meta.sublabel,
        blocks: convertNodes($, p.children, ctx),
      });
    }
    // anything after the panels that is real content (e.g. a trailing recap) -> last page? keep as footer text
    const after = kids.slice(firstPanelIdx).filter((k) => k.type === 'tag' && !panels.toArray().includes(k));
    const tail = convertNodes($, after, ctx).filter((b) => b.type !== 'hr');
    if (tail.length && doc.pages.length) doc.pages[doc.pages.length - 1].blocks.push(...tail);
  } else {
    const root = $('.wrap, .container').first();
    const rootEl = root.length ? root[0] : body[0];
    doc.pages.push({ id: 'index', label: 'Guide', blocks: convertNodes($, rootEl.children, ctx) });
    // sibling content outside .wrap (rare)
  }
  doc.footer = ctx.footer;
  doc.unknown = ctx.unknown ? [...ctx.unknown] : [];
  return doc;
}
