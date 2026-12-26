// Builds the Blueprint topics (node reference + example games) straight into the
// site's block vocabulary, from sources/blueprint and the pictures in
// public/blueprint (see scripts/blueprint-shots.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGraph, readNodeDocs, readPages, TYPED } from './blueprint-spec.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = 'sources/blueprint';
const src = path.join(root, SRC);
const pictures = path.join(root, 'public', 'blueprint');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** `code` spans in the hand written text. */
const rich = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const slugOf = (kind) => kind.toLowerCase().replace(/\./g, '-');

// Order of the node reference. [slug, title, library category, summary]
const GROUPS = [
  ['events', 'Events', 'Events', 'Where every chain starts: game start, every frame, input, timers and collisions.'],
  ['flow', 'Flow control', 'Flow', 'Branch, sequence, loops, delays and gates.'],
  ['variables', 'Variables', 'Variables', 'Read and write the values an entity keeps between frames.'],
  ['lists', 'Lists', 'Lists', 'Variables that hold many values: add, remove, look up and walk through them.'],
  ['input', 'Input', 'Input', 'Keyboard, mouse and named input actions.'],
  ['math', 'Math', 'Math', 'Arithmetic, comparisons, limits, random numbers and time.'],
  ['text', 'Text', 'Text', 'Build and compare text.'],
  ['logic', 'Logic', 'Logic', 'And, Or, Not.'],
  ['vector', 'Vector2', 'Vector', 'Positions and directions as x, y pairs.'],
  ['color', 'Color', 'Color', 'Colours for lights.'],
  ['entity', 'Entity', 'Entity', 'This entity, other entities, tags, spawning and road travel.'],
  ['messages', 'Messages', 'Messages', 'Talk to another entity or to the scene, and deal damage.'],
  ['movement', 'Movement', 'Movement', 'Platformer, top-down and grid controllers with collision.'],
  ['tiles', 'Tiles', 'Tiles', 'Ask the tile map what is there, and break tiles.'],
  ['animation', 'Animation', 'Animation', 'Play and read animation states.'],
  ['tween', 'Tween', 'Tween', 'Move, turn, scale and fade over time with easing.'],
  ['camera', 'Camera', 'Camera', 'Follow, zoom, move and shake.'],
  ['light', 'Light', 'Light', 'Point lights and ambient darkness.'],
  ['particles', 'Particles', 'Particles', 'One-shot effects and emitters.'],
  ['audio', 'Audio', 'Audio', 'Play and control sounds.'],
  ['button', 'Button', 'Button', 'UI buttons, also usable as HUD labels.'],
  ['ui', 'UI', 'UI', 'Labels and bars: score text, health bars.'],
  ['scene', 'Scene', 'Scene', 'Change, restart and fade scenes, and spawn points.'],
  ['game', 'Game', 'Game', 'Values that outlive a scene, pause, save files and quit.'],
  ['debug', 'Debug', 'Debug', 'Print to the console.'],
];

const TYPE_NAME = { float: 'number', bool: 'true / false', string: 'text', Vector2: 'Vector2', vec2: 'Vector2', key: 'key', color: 'colour', entity: 'entity', exec: 'execution' };

function image(name, alt, caption) {
  const file = path.join(pictures, `${name}.png`);
  if (!fs.existsSync(file)) throw new Error(`missing picture ${name}.png: run "npm run shots"`);
  const head = fs.readFileSync(file).subarray(16, 24);
  // Exported at 2 pixels per editor unit: half size is the editor at 100% zoom.
  return {
    type: 'image',
    src: `/blueprint/${name}.png`,
    alt,
    caption,
    width: Math.round(head.readUInt32BE(0) / 2),
    height: Math.round(head.readUInt32BE(4) / 2),
  };
}

const heading = (level, id, text) => ({ type: 'heading', level, id, html: esc(text) });
const p = (text, variant) => ({ type: 'p', html: rich(text), ...(variant ? { variant } : {}) });
const cell = (html) => ({ html });
const table = (head, rows) => ({
  type: 'table',
  variant: 'api',
  head: [head.map((h) => ({ html: esc(h), th: true }))],
  rows: rows.map((r) => r.map(cell)),
});

export function buildBlueprintDocs() {
  const meta = JSON.parse(fs.readFileSync(path.join(src, 'nodes.json'), 'utf8'));
  const docs = readNodeDocs(path.join(src, 'nodes'));
  const byKind = new Map(meta.map((n) => [n.kind, n]));
  for (const n of meta) if (!docs.has(n.kind)) throw new Error(`blueprint: node ${n.kind} has no documentation`);
  for (const k of docs.keys()) if (!byKind.has(k)) throw new Error(`blueprint: ${k} is documented but not in the editor`);

  const title = (kind) => {
    const n = byKind.get(kind);
    const m = TYPED.exec(kind);
    const type = { Float: 'number', Bool: 'true / false', Vec2: 'Vector2', String: 'text', Entity: 'entity' };
    return m ? `${n.title} (${type[m[2]]})` : n.title;
  };
  const groupOf = (kind) => {
    const g = GROUPS.find((x) => x[2] === byKind.get(kind).category);
    if (!g) throw new Error(`blueprint: category of ${kind} is not listed in GROUPS`);
    return g;
  };
  const sizeOf = new Map(GROUPS.map((g) => [g[0], meta.filter((n) => n.category === g[2]).length]));
  const nodeUrl = (kind) => {
    const g = groupOf(kind)[0];
    return sizeOf.get(g) === 1 ? `/docs/bp-${g}` : `/docs/bp-${g}/${slugOf(kind)}`;
  };
  const nodeLink = (kind, text) => `<a href="${nodeUrl(kind)}">${esc(text ?? title(kind))}</a>`;

  /** "Build it": the nodes to add and the wires to draw, read from the graph itself. */
  function recipe(bp) {
    if (bp.graphs.length === 1) return recipePage(bp, bp.graphs[0], true);
    const blocks = [];
    bp.graphs.forEach((g, i) => {
      blocks.push(p(i === 0 ? 'On the event graph:' : `On the function page \`${g.name}\` (click \`+ Function\` above the canvas, then double click the tab to name it):`));
      blocks.push(...recipePage(bp, g, i === 0));
    });
    return blocks;
  }
  function recipePage(bp, g, withVariables) {
    const nodeName = (n) => {
      const t = byKind.get(n.kind).title;
      return n.var ? `${t} ${n.var}` : t;
    };
    // Number nodes that share a name, so a wire list is unambiguous.
    const total = {};
    for (const n of g.nodes) total[nodeName(n)] = (total[nodeName(n)] || 0) + 1;
    const seen = {};
    const label = new Map();
    for (const n of g.nodes) {
      const base = nodeName(n);
      seen[base] = (seen[base] || 0) + 1;
      label.set(n.id, total[base] > 1 ? `${base} #${seen[base]}` : base);
    }
    const blocks = [];
    if (withVariables && bp.kind !== 'Entity')
      blocks.push(p(bp.kind === 'Scene'
        ? 'This is a scene Blueprint: select nothing, then click New Blueprint under Scene Blueprint in the Inspector.'
        : 'This is a Button Blueprint: select the button, then click New Blueprint in the Inspector.'));
    if (withVariables && bp.variables?.length) {
      blocks.push(p('Variables to create first:'));
      blocks.push(table(['Name', 'Type', 'Start value'], bp.variables.map((v) => [
        `<code>${esc(v.name)}</code>`,
        esc(TYPE_NAME[v.type]) + (v.list ? ', list' : '') + (v.instance ? ', set per object' : ''),
        esc(v.value || 'empty'),
      ])));
    }
    if (g.comments?.length)
      blocks.push(p(`Comment boxes (select the nodes, press C, type the title): ${g.comments.map((c) => `"${c.text}"`).join(', ')}.`));
    blocks.push({
      type: 'list',
      ordered: true,
      items: g.nodes.map((n) => {
        const values = Object.entries(n.defaults || {}).map(([k, v]) => `<code>${esc(k)} = ${esc(v)}</code>`).join(', ');
        return { html: `Add ${nodeLink(n.kind, label.get(n.id))}${values ? `, set ${values}` : ''}` };
      }),
    });
    if (g.links.length)
      blocks.push(table(['Wire from', 'To'], g.links.map((l) => [
        `${esc(label.get(l.from))} <code>${esc(l.out)}</code>`,
        `${esc(label.get(l.to))} <code>${esc(l.in)}</code>`,
      ])));
    return blocks;
  }

  /** Pictures of the function pages of an example (the first picture is its event graph). */
  const pageImages = (name, bp) => bp.graphs.slice(1).map((g, i) =>
    image(`${name}.page${i + 1}`, `Function page ${g.name}`, `The function page ${g.name}.`));

  function nodePage(kind) {
    const n = byKind.get(kind);
    const d = docs.get(kind);
    for (const name of Object.keys(d.pins))
      if (!n.pins.some((x) => x.name === name)) throw new Error(`blueprint: ${kind} has no pin "${name}"`);
    const blocks = [p(d.summary, 'lead'), p(`Node id: \`${kind}\` · Palette category: ${n.category}`, 'meta')];
    blocks.push(image(`node-${kind}`, `The ${title(kind)} node`, `The ${title(kind)} node in the editor.`));
    blocks.push(heading(2, 'what-it-does', 'What it does'));
    for (const t of d.detail) blocks.push(p(t));
    if (n.pins.length) {
      blocks.push(heading(2, 'pins', 'Pins'));
      blocks.push(table(['Pin', 'Side', 'Type', 'Default', 'Meaning'], n.pins.map((x) => {
        const meaning = d.pins[x.name] ?? (x.type !== 'exec' ? '' : x.dir === 'in' ? 'Runs the node.' : 'Continues the chain.');
        if (!meaning) throw new Error(`blueprint: ${kind} pin "${x.name}" is not described`);
        return [
          `<code>${esc(x.name)}</code>`,
          x.dir === 'in' ? 'input' : 'output',
          esc(TYPE_NAME[x.type] ?? x.type),
          x.def ? `<code>${esc(x.def)}</code>` : '',
          rich(meaning),
        ];
      })));
    }
    if (d.notes.length)
      blocks.push({ type: 'callout', kind: 'warn', title: 'Keep in mind', blocks: d.notes.map((t) => p(t)) });
    const bp = parseGraph(d.graph, kind);
    blocks.push(heading(2, 'example', `Example: ${d.useTitle}`));
    for (const t of d.useText) blocks.push(p(t));
    blocks.push(image(`use-${kind}`, `${d.useTitle}: connected nodes`, `${d.useTitle} — the connected nodes.`));
    blocks.push(...pageImages(`use-${kind}`, bp));
    blocks.push(heading(3, 'build-it', 'Build it'));
    blocks.push(...recipe(bp));
    return { slug: slugOf(kind), title: title(kind), sublabel: n.category, kind: 'reference', src: `${SRC}/nodes/${d.file}`, blocks };
  }

  const brand = ['#3b5fc0', '#27407f'];
  const topic = (slug, ttl, category, summary, pages, colors = brand) => ({
    slug,
    title: ttl,
    heading: esc(ttl),
    category,
    summary,
    lead: esc(summary),
    badges: [],
    brand: colors[0],
    brandDark: colors[1],
    preface: [],
    sources: [...new Set(pages.map((x) => x.src))],
    pages,
  });

  const nodeTopics = GROUPS.map(([slug, ttl, category, summary]) =>
    topic(`bp-${slug}`, `${ttl} nodes`, 'blueprint-nodes', summary,
      meta.filter((n) => n.category === category).map((n) => nodePage(n.kind))));

  function handPages(file) {
    return readPages(path.join(src, 'pages', file)).map((pg) => {
      const blocks = [];
      let h = 0;
      for (const part of pg.parts) {
        if (part.type === 'heading') blocks.push(heading(2, `s${++h}-${part.text.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, part.text));
        else if (part.type === 'p') blocks.push(p(part.text));
        else if (part.type === 'list') blocks.push({ type: 'list', ordered: false, items: part.items.map((t) => ({ html: rich(t) })) });
        else if (part.type === 'table') blocks.push(table(part.head, part.rows.map((r) => r.map(rich))));
        else {
          const bp = parseGraph(part.lines, part.name);
          blocks.push(image(`game-${part.name}`, `${part.caption}: connected nodes`, `${part.caption}.`));
          blocks.push(...pageImages(`game-${part.name}`, bp));
          blocks.push({ type: 'callout', kind: 'note', variant: 'details', title: 'Build it: nodes, values and wires', blocks: recipe(bp) });
        }
      }
      return { slug: pg.slug, title: pg.title, kind: pg.kind, src: `${SRC}/pages/${file}`, blocks };
    });
  }

  // The index: every node, one line each, linked to its page.
  const index = [];
  for (const [slug, ttl, category] of GROUPS) {
    index.push(heading(2, slug, `${ttl} nodes`));
    index.push(table(['Node', 'What it does'], meta.filter((n) => n.category === category)
      .map((n) => [nodeLink(n.kind), rich(docs.get(n.kind).summary)])));
  }
  const start = handPages('start.txt');
  start.push({ slug: 'all-nodes', title: `All ${meta.length} nodes`, kind: 'reference', src: `${SRC}/nodes`, blocks: index });

  return [
    topic('bp-start', 'Blueprint basics', 'blueprint',
      'Visual scripting for entities: how to use the Blueprint editor, and an index of every node.', start),
    topic('bp-guides', 'Blueprint guides', 'blueprint',
      'Input actions, lists, messages, scenes and saving, tweens, enemies, functions, comment boxes, Button Blueprints and the debugger.',
      handPages('guides.txt'), ['#6a4fb3', '#44327a']),
    ...nodeTopics,
    topic('bp-platformer', 'Simple platformer', 'blueprint-games',
      'A small platformer in three steps: movement, power-ups and effects.', handPages('platformer.txt'), ['#2f8f5b', '#1d5c3a']),
    topic('bp-tower-defence', 'Tower defence', 'blueprint-games',
      'Enemies on a road, towers you build with a click, lives, win and lose.', handPages('tower-defence.txt'), ['#b4552f', '#7c3a20']),
  ];
}

