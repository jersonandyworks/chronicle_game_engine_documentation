#!/usr/bin/env node
// Import the scanned documentation sources into this Next.js project.
//
//   node scripts/import-docs.mjs [--root <repo root>]
//
// Reads the HTML / Markdown / C++ files named in scripts/manifest.mjs, converts every
// design element to the block vocabulary in src/lib/types.ts, resolves cross links,
// de-duplicates, and writes:
//   content/site.json            navigation tree (categories -> topics -> pages)
//   content/topics/<slug>.json   one file per topic (hero + pages + blocks)
//   public/search-index.json     flat full-text index used by the client search
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { parseDoc, escapeHtml } from './lib/convert.mjs';
import { categories, topics, KINDS } from './manifest.mjs';
import { buildBlueprintDocs } from './lib/blueprint.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..');
const argRoot = process.argv.indexOf('--root');
const repoRoot = path.resolve(argRoot > -1 ? process.argv[argRoot + 1] : path.join(projectRoot, '..'));

const warnings = [];
const warn = (m) => warnings.push(m);

// ------------------------------------------------------------------ helpers

const CATEGORY_BRAND = {
  'getting-started': ['#e8590c', '#b34700'],
  engine: ['#1f6feb', '#0d3b66'],
  scripting: ['#2f7fa8', '#1d5675'],
  blueprint: ['#3b5fc0', '#27407f'],
  'blueprint-nodes': ['#3b5fc0', '#27407f'],
  'blueprint-games': ['#2f8f5b', '#1d5c3a'],
  'editor-dev': ['#5a78b4', '#3f5a90'],
  design: ['#c8922e', '#9a6c17'],
};

function darken(hex, f = 0.72) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

const stripTags = (h) =>
  h
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

/** GitHub-style heading slug so Markdown `#anchor` links keep working. */
function ghSlug(text) {
  return stripTags(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-')
    .replace(/-+/g, '-');
}

const clone = (v) => JSON.parse(JSON.stringify(v));

/** Visit every block (depth-first), including those nested in cards, callouts, lists, cells, file tabs. */
function walkBlocks(blocks, fn) {
  for (const b of blocks) {
    fn(b);
    if (b.blocks) walkBlocks(b.blocks, fn);
    if (b.tabs) for (const t of b.tabs) walkBlocks(t.blocks, fn);
    if (b.items) for (const it of b.items) if (it.blocks) walkBlocks(it.blocks, fn);
    for (const rows of [b.head, b.rows]) {
      if (rows) for (const row of rows) for (const c of row) if (c.blocks) walkBlocks(c.blocks, fn);
    }
  }
}

/** Apply fn to every inline-HTML string in a block tree. */
function mapHtml(blocks, fn) {
  walkBlocks(blocks, (b) => {
    if (typeof b.html === 'string') b.html = fn(b.html);
    if (typeof b.title === 'string' && b.type === 'callout') b.title = fn(b.title);
    if (b.items) for (const it of b.items) if (typeof it.html === 'string') it.html = fn(it.html);
    for (const rows of [b.head, b.rows]) {
      if (rows) for (const row of rows) for (const c of row) if (typeof c.html === 'string') c.html = fn(c.html);
    }
  });
}

// ------------------------------------------------------------------ source loading

const docCache = new Map();

function loadSource(rel) {
  if (docCache.has(rel)) return docCache.get(rel);
  const abs = path.join(repoRoot, rel);
  if (!fs.existsSync(abs)) throw new Error(`source not found: ${rel}`);
  const raw = fs.readFileSync(abs, 'utf8');
  let doc;
  if (rel.endsWith('.md')) {
    const html = `<html><head><title></title></head><body><div class="wrap">${marked.parse(raw, { gfm: true })}</div></body></html>`;
    doc = parseDoc(html);
    const h1 = /^#\s+(.+)$/m.exec(raw);
    doc.heading = h1 ? escapeHtml(h1[1].replace(/`/g, '')) : path.basename(rel);
    doc.title = h1 ? h1[1] : path.basename(rel);
  } else if (rel.endsWith('.cpp')) {
    doc = {
      title: path.basename(rel),
      heading: escapeHtml(path.basename(rel)),
      badges: [],
      preface: [],
      pages: [
        {
          id: 'index',
          label: 'Example',
          blocks: [{ type: 'code', lang: 'cpp', filename: path.basename(rel), text: raw.replace(/\s+$/, '') }],
        },
      ],
      unknown: [],
    };
  } else {
    doc = parseDoc(raw);
  }
  for (const u of doc.unknown || []) warn(`${rel}: unrecognised element ${u} (flattened)`);
  docCache.set(rel, doc);
  return doc;
}

// ------------------------------------------------------------------ transforms (de-duplication cuts)

function applyCuts(blocks, cuts) {
  let out = blocks;
  for (const cut of cuts || []) {
    const next = [];
    let level = null;
    let inserted = false;
    let removed = 0;
    for (const b of out) {
      if (b.type === 'heading') {
        if (level !== null && b.level <= level) level = null;
        if (level === null && cut.sections.some((re) => re.test(stripTags(b.html)))) {
          level = b.level;
          removed++;
          if (!inserted && cut.replaceWith) {
            inserted = true;
            next.push({
              type: 'callout',
              kind: cut.replaceWith.kind || 'tip',
              title: cut.replaceWith.title,
              blocks: [{ type: 'p', html: cut.replaceWith.html }],
            });
          }
          continue;
        }
      }
      if (level !== null) continue;
      next.push(b);
    }
    if (!removed) warn(`cut matched nothing: ${cut.sections.map(String).join(', ')}`);
    out = next;
  }
  return out;
}

// ------------------------------------------------------------------ assemble topics

const catById = Object.fromEntries(categories.map((c) => [c.id, c]));
const assembled = [];
const idMap = new Map(); // `${src}#${id}` -> {topic, page}
const srcTopic = new Map(); // src file -> {topic, page} of its first page (for bare file links)
const topicBySlug = new Map();

for (const t of topics) {
  if (!catById[t.category]) throw new Error(`topic ${t.slug}: unknown category ${t.category}`);
  const leadSrc = t.leadFrom || t.pages[0].src;
  const leadDoc = loadSource(leadSrc);
  const baseDoc = loadSource(t.pages[0].src);
  const pages = [];
  for (const spec of t.pages) {
    const doc = loadSource(spec.src);
    const dp = doc.pages.find((p) => p.id === spec.tab) || (spec.raw ? doc.pages[0] : null);
    if (!dp) throw new Error(`topic ${t.slug}: ${spec.src} has no page "${spec.tab}" (have: ${doc.pages.map((p) => p.id).join(', ')})`);
    let blocks = clone(dp.blocks);
    blocks = applyCuts(blocks, spec.cut);

    // unique heading ids (generate github-style slugs when the source had none)
    const used = new Set();
    walkBlocks(blocks, (b) => {
      if (b.type !== 'heading') return;
      let id = b.id || ghSlug(b.html);
      if (!id) id = 'section';
      const base = id;
      let n = 1;
      while (used.has(id)) id = `${base}-${n++}`;
      used.add(id);
      b.id = id;
    });
    walkBlocks(blocks, (b) => {
      if (b.id) idMap.set(`${spec.src}#${b.id}`, { topic: t.slug, page: spec.slug });
    });
    pages.push({
      slug: spec.slug,
      title: spec.title,
      sublabel: dp.sublabel,
      kind: spec.kind,
      src: spec.src,
      blocks,
    });
    if (!srcTopic.has(spec.src)) srcTopic.set(spec.src, { topic: t.slug, page: spec.slug });
  }
  const brandCat = CATEGORY_BRAND[t.category];
  const brand = baseDoc.brand || brandCat[0];
  const topic = {
    slug: t.slug,
    title: t.title,
    heading: t.heading || baseDoc.heading || escapeHtml(t.title),
    category: t.category,
    summary: t.summary,
    lead: leadDoc.lead || escapeHtml(t.summary),
    badges: leadDoc.badges || [],
    brand,
    brandDark: baseDoc.brandDark || (baseDoc.brand ? darken(baseDoc.brand) : brandCat[1]),
    preface: clone(baseDoc.preface || []),
    footer: baseDoc.footer,
    sources: [...new Set(t.pages.map((p) => p.src))],
    pages,
  };
  // the preface (e.g. a "read this first" callout) only belongs to topics that include the doc's first tab
  if (t.pages[0].tab !== loadSource(t.pages[0].src).pages[0].id) topic.preface = [];
  assembled.push(topic);
  topicBySlug.set(t.slug, topic);
}

// ------------------------------------------------------------------ link resolution

const basenameToSrc = new Map();
for (const src of srcTopic.keys()) basenameToSrc.set(path.basename(src), src);
// superseded duplicates resolve to the surviving copy
basenameToSrc.set('lightology-doc.html', ED_SRC('lightology-doc.html'));
function ED_SRC(n) {
  return `raylib2DEditor/docs/${n}`;
}

const pageHref = (topic, page, id) => {
  const t = topicBySlug.get(topic);
  const single = t.pages.length === 1;
  const p = t.pages.find((x) => x.slug === page);
  const base = single ? `/docs/${topic}` : `/docs/${topic}/${page}`;
  void p;
  return id ? `${base}#${id}` : base;
};

function resolveHref(href, srcFile, where) {
  if (/^(https?:|mailto:)/i.test(href)) return href;
  if (href.startsWith('xref:')) {
    const m = /^xref:([^/#]+)(?:\/([^#]+))?(?:#(.+))?$/.exec(href);
    if (!m) return null;
    const t = topicBySlug.get(m[1]);
    if (!t) { warn(`${where}: xref to unknown topic ${m[1]}`); return null; }
    const page = m[2] || t.pages[0].slug;
    if (m[3] && !idMap.has(`${t.pages.find((p) => p.slug === page)?.src}#${m[3]}`)) {
      warn(`${where}: xref target ${href} not found`);
    }
    return pageHref(m[1], page, m[3]);
  }
  if (href.startsWith('#')) {
    const id = href.slice(1);
    const hit = idMap.get(`${srcFile}#${id}`);
    if (!hit) return null;
    return { local: true, ...hit, id };
  }
  const m = /(?:^|\/)([^/#]+\.html)(?:#(.*))?$/.exec(href);
  if (m) {
    const src = basenameToSrc.get(m[1]);
    if (!src) return null;
    if (m[2]) {
      const hit = idMap.get(`${src}#${m[2]}`);
      if (hit) return pageHref(hit.topic, hit.page, m[2]);
    }
    const first = srcTopic.get(src);
    return first ? pageHref(first.topic, first.page) : null;
  }
  return null;
}

for (const topic of assembled) {
  for (const page of topic.pages) {
    const where = `${topic.slug}/${page.slug}`;
    const rewrite = (html) =>
      html.replace(/<a href="([^"]*)">([\s\S]*?)<\/a>/g, (all, hrefEsc, inner) => {
        const href = hrefEsc.replace(/&amp;/g, '&');
        const r = resolveHref(href, page.src, where);
        if (r === null) {
          if (!/^(https?:)/i.test(href)) warn(`${where}: dropped unresolved link ${href}`);
          return inner;
        }
        if (typeof r === 'string') return `<a href="${escapeHtml(r)}">${inner}</a>`;
        const base = r.topic === topic.slug && r.page === page.slug ? '' : pageHref(r.topic, r.page);
        return `<a href="${escapeHtml(base)}#${escapeHtml(r.id)}">${inner}</a>`;
      });
    mapHtml(page.blocks, rewrite);
  }
  // topic preface links resolve against the first page's source
  const first = topic.pages[0];
  mapHtml(topic.preface, (html) =>
    html.replace(/<a href="([^"]*)">([\s\S]*?)<\/a>/g, (all, hrefEsc, inner) => {
      const r = resolveHref(hrefEsc.replace(/&amp;/g, '&'), first.src, topic.slug);
      if (r === null) return inner;
      if (typeof r === 'string') return `<a href="${escapeHtml(r)}">${inner}</a>`;
      const base = r.topic === topic.slug && r.page === first.slug ? '' : pageHref(r.topic, r.page);
      return `<a href="${escapeHtml(base)}#${escapeHtml(r.id)}">${inner}</a>`;
    }),
  );
}

// "see physics-engine.html" style mentions in prose -> real links
const docNames = new Map(); // file basename -> href
for (const [src, first] of srcTopic) docNames.set(path.basename(src), pageHref(first.topic, first.page));
const nameRe = new RegExp(
  `(?:docs/)?(${[...docNames.keys()].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
  'g',
);
function autoLink(html) {
  // split into tags / text so we never touch attributes or text already inside <a>
  const parts = html.split(/(<[^>]+>)/);
  let inA = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.startsWith('<')) {
      if (/^<a[\s>]/i.test(p)) inA++;
      else if (/^<\/a>/i.test(p)) inA = Math.max(0, inA - 1);
      continue;
    }
    if (inA) continue;
    parts[i] = p.replace(nameRe, (all, name) => `<a href="${docNames.get(name)}">${all}</a>`);
  }
  return parts.join('');
}
for (const topic of assembled) for (const page of topic.pages) mapHtml(page.blocks, autoLink);

// Blueprint docs are generated as blocks with their links already resolved, so
// they join after the link passes above.
assembled.push(...buildBlueprintDocs());

// ------------------------------------------------------------------ toc + search index

function blockText(b, out) {
  switch (b.type) {
    case 'image':
      out.push(b.caption || b.alt); break;
    case 'p': case 'stephead': case 'diagram':
      out.push(stripTags(b.html)); break;
    case 'heading':
      out.push(stripTags(b.html)); break;
    case 'list':
      for (const it of b.items) { if (it.html) out.push(stripTags(it.html)); if (it.blocks) it.blocks.forEach((x) => blockText(x, out)); }
      break;
    case 'table':
      for (const rows of [b.head, b.rows]) for (const r of rows) for (const c of r) { if (c.html) out.push(stripTags(c.html)); if (c.blocks) c.blocks.forEach((x) => blockText(x, out)); }
      break;
    case 'callout': case 'card':
      if (b.title) out.push(stripTags(b.title));
      b.blocks.forEach((x) => blockText(x, out));
      break;
    case 'filetabs':
      for (const t of b.tabs) { out.push(t.label); t.blocks.forEach((x) => blockText(x, out)); }
      break;
    default: break;
  }
}

const IDENT = /[A-Za-z_][A-Za-z0-9_]*(?:(?:::|\.|->)[A-Za-z_][A-Za-z0-9_]*)*/g;
function codeSymbols(blocks, into) {
  walkBlocks(blocks, (b) => {
    if (b.type === 'code') {
      if (b.filename) into.add(b.filename);
      for (const m of b.text.matchAll(IDENT)) if (m[0].length > 3) into.add(m[0]);
    }
  });
}

function tocOf(blocks, acc = []) {
  for (const b of blocks) {
    if (b.type === 'heading' && b.level <= 3 && b.id) acc.push({ id: b.id, level: b.level, num: b.num, text: stripTags(b.html) });
    else if (b.type === 'card') tocOf(b.blocks, acc);
  }
  return acc;
}

const searchIndex = [];
let sid = 0;
for (const topic of assembled) {
  const cat = catById[topic.category];
  const push = (page, heading, anchor, blocks, extraText = '') => {
    const texts = [];
    blocks.forEach((b) => blockText(b, texts));
    const syms = new Set();
    codeSymbols(blocks, syms);
    const text = (extraText + ' ' + texts.join(' ')).replace(/\s+/g, ' ').trim();
    if (!text && !heading) return;
    searchIndex.push({
      id: sid++,
      topic: topic.slug,
      topicTitle: topic.title,
      category: topic.category,
      page: page.slug,
      pageTitle: page.title,
      kind: page.kind,
      heading,
      anchor,
      text: text.slice(0, 2400),
      symbols: [...syms].slice(0, 90).join(' ').slice(0, 1800),
    });
  };
  // overview entry
  push({ slug: '', title: 'Overview', kind: 'guide' }, topic.title, '', [], stripTags(topic.heading) + ' ' + stripTags(topic.lead) + ' ' + topic.summary);
  for (const page of topic.pages) {
    // split at h2/h3; blocks inside cards belong to the current segment
    let cur = { heading: page.title, anchor: '', blocks: [] };
    const flush = () => { if (cur.blocks.length || cur.anchor) push(page, cur.heading, cur.anchor, cur.blocks); };
    const feed = (blocks) => {
      for (const b of blocks) {
        if (b.type === 'heading' && b.level <= 3) {
          flush();
          cur = { heading: stripTags(b.html), anchor: b.id, blocks: [] };
        } else if (b.type === 'card' && b.blocks.some((x) => x.type === 'heading' && x.level <= 3)) {
          feed(b.blocks);
        } else cur.blocks.push(b);
      }
    };
    feed(page.blocks);
    flush();
  }
}

// ------------------------------------------------------------------ write output

const outContent = path.join(projectRoot, 'content');
fs.rmSync(outContent, { recursive: true, force: true });
fs.mkdirSync(path.join(outContent, 'topics'), { recursive: true });
fs.mkdirSync(path.join(projectRoot, 'public'), { recursive: true });

const site = {
  generatedAt: new Date().toISOString(),
  kinds: KINDS,
  categories: categories.map((c) => ({
    ...c,
    topics: assembled.filter((t) => t.category === c.id).map((t) => t.slug),
  })),
  topics: assembled.map((t) => ({
    slug: t.slug,
    title: t.title,
    category: t.category,
    summary: t.summary,
    brand: t.brand,
    brandDark: t.brandDark,
    pages: t.pages.map((p) => ({ slug: p.slug, title: p.title, sublabel: p.sublabel, kind: p.kind, toc: tocOf(p.blocks) })),
  })),
};
fs.writeFileSync(path.join(outContent, 'site.json'), JSON.stringify(site));
for (const t of assembled) {
  const data = {
    ...t,
    pages: t.pages.map(({ src, ...p }) => ({ ...p, sources: [src] })),
  };
  fs.writeFileSync(path.join(outContent, 'topics', `${t.slug}.json`), JSON.stringify(data));
}
fs.writeFileSync(path.join(projectRoot, 'public', 'search-index.json'), JSON.stringify(searchIndex));

// ------------------------------------------------------------------ report
let blocksTotal = 0;
let codeTotal = 0;
for (const t of assembled) for (const p of t.pages) walkBlocks(p.blocks, (b) => { blocksTotal++; if (b.type === 'code') codeTotal++; });
console.log(`topics: ${assembled.length}  pages: ${assembled.reduce((n, t) => n + t.pages.length, 0)}  blocks: ${blocksTotal}  code blocks: ${codeTotal}  search entries: ${searchIndex.length}`);
const seen = new Set();
for (const w of warnings) if (!seen.has(w)) { seen.add(w); console.warn('warn:', w); }
