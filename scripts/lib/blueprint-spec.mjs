// Parser for the Blueprint documentation sources in sources/blueprint.
import fs from 'node:fs';
import path from 'node:path';

const NODE_LINE = /^(\w+)\s*=\s*([a-z]+\.[A-Za-z0-9]+)(?::(\w+))?(\s.*)?$/;
const ARG = /(\w+)=("[^"]*"|\S+)/g;
const unquote = (s) => (s.startsWith('"') ? s.slice(1, -1) : s);

/** One graph in the short notation -> the editor's .bp JSON. */
// Besides nodes and wires:
//   var <name> <type>[list|instance] <value>   type: float bool vec2 string entity
//   kind Scene | kind Button                    what the Blueprint is for
//   page <Name>                                 the lines after it are that function's page
//   comment "<text>" [node]                     a comment box around the chain <node> is in
//                                               (no node: around the whole page)
export function parseGraph(lines, where) {
  const variables = [];
  let nodes = [];
  let links = [];
  let comments = [];
  let ids = new Map();
  let kind = 'Entity';
  const graphs = [{ name: 'EventGraph', nodes, links, comments }];
  for (const line of lines) {
    if (!line.trim()) continue;
    const v = /^var\s+(\w+)\s+(float|bool|vec2|string|entity)(\[\]|\*)?\s*(.*)$/.exec(line);
    if (v) {
      const entry = { name: v[1], type: v[2] };
      const value = unquote(v[4].trim());
      if (value) entry.value = value;
      if (v[3] === '[]') entry.list = true;
      if (v[3] === '*') entry.instance = true;
      variables.push(entry);
      continue;
    }
    const k = /^kind\s+(Scene|Button)$/.exec(line);
    if (k) {
      kind = k[1];
      continue;
    }
    const pg = /^page\s+(\w+)$/.exec(line);
    if (pg) {
      nodes = [];
      links = [];
      comments = [];
      ids = new Map();
      graphs.push({ name: pg[1], nodes, links, comments });
      continue;
    }
    const c = /^comment\s+"([^"]*)"(?:\s+(\w+))?$/.exec(line);
    if (c) {
      const anchor = c[2] ? ids.get(c[2]) : null;
      if (c[2] && !anchor) throw new Error(`${where}: comment around unknown node "${c[2]}"`);
      // y = -12345 marks a box the picture tool still has to fit (x = the node it goes around, 0 = all).
      comments.push({ id: comments.length + 1, x: anchor ? anchor.id : 0, y: -12345, w: 240, h: 140, text: c[1] });
      continue;
    }
    const n = NODE_LINE.exec(line);
    if (n) {
      if (ids.has(n[1])) throw new Error(`${where}: node name "${n[1]}" used twice`);
      const node = { id: nodes.length + 1, kind: n[2], x: 0, y: 0 };
      const defaults = {};
      for (const m of (n[4] || '').matchAll(ARG)) defaults[m[1]] = unquote(m[2]);
      if (Object.keys(defaults).length) node.defaults = defaults;
      if (n[3]) node.var = n[3];
      ids.set(n[1], node);
      nodes.push(node);
      continue;
    }
    const chain = line.split(/\s+>\s+/);
    if (chain.length < 2) throw new Error(`${where}: cannot read "${line}"`);
    chain.forEach((token, i) => {
      if (i === 0) return;
      const [a, aPin] = chain[i - 1].trim().split('.');
      const [b, bPin] = token.trim().split('.');
      const from = ids.get(a);
      const to = ids.get(b);
      if (!from || !to) throw new Error(`${where}: unknown node in "${line}"`);
      // A pin written on a middle token belongs to the side it was read from.
      links.push({
        from: from.id,
        out: (i - 1 === 0 ? aPin : undefined) || 'then',
        to: to.id,
        in: (i === chain.length - 1 ? bPin : undefined) || 'exec',
      });
    });
  }
  for (const g of graphs) if (!g.comments.length) delete g.comments;
  // The picture tool saves each file again at the lowest version that holds it.
  const bp = { format: 'rl2d-blueprint', version: 4, kind, graphs };
  if (variables.length) bp.variables = variables;
  return bp;
}

/** nodes/*.txt -> Map(kind -> entry) */
export function readNodeDocs(dir) {
  const out = new Map();
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.txt')).sort()) {
    let e = null;
    let inGraph = false;
    for (const line of fs.readFileSync(path.join(dir, file), 'utf8').split('\n')) {
      if (line.startsWith('### ')) {
        const kind = line.slice(4).trim();
        if (out.has(kind)) throw new Error(`${file}: ${kind} documented twice`);
        e = { kind, file, summary: '', detail: [], pins: {}, notes: [], useTitle: '', useText: [], graph: [] };
        out.set(kind, e);
        inGraph = false;
      } else if (!e) continue;
      else if (inGraph) e.graph.push(line);
      else if (line === 'G:') inGraph = true;
      else if (line.startsWith('S: ')) e.summary = line.slice(3);
      else if (line.startsWith('D: ')) e.detail.push(line.slice(3));
      else if (line.startsWith('N: ')) e.notes.push(line.slice(3));
      else if (line.startsWith('U: ')) e.useTitle = line.slice(3);
      else if (line.startsWith('T: ')) e.useText.push(line.slice(3));
      else if (line.startsWith('P ')) {
        const m = /^P (\w+): (.*)$/.exec(line);
        if (!m) throw new Error(`${file}: bad pin line "${line}"`);
        e.pins[m[1]] = m[2];
      } else if (line.trim()) throw new Error(`${file}: cannot read "${line}"`);
    }
  }
  return out;
}

/** pages/<name>.txt -> [{ slug, title, kind, parts: [...] }] */
export function readPages(file) {
  const pages = [];
  let page = null;
  let graph = null;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (graph) {
      if (line === '@end') graph = null;
      else graph.lines.push(line);
      continue;
    }
    let m;
    if ((m = /^=== (\S+) \| (.+) \| (\w+)$/.exec(line))) {
      page = { slug: m[1], title: m[2], kind: m[3], parts: [] };
      pages.push(page);
    } else if (!line.trim()) continue;
    else if ((m = /^@graph (\S+) (.+)$/.exec(line))) {
      graph = { type: 'graph', name: m[1], caption: m[2], lines: [] };
      page.parts.push(graph);
    } else if (line.startsWith('## ')) page.parts.push({ type: 'heading', text: line.slice(3) });
    else if (line.startsWith('- ')) {
      const last = page.parts.at(-1);
      if (last?.type === 'list') last.items.push(line.slice(2));
      else page.parts.push({ type: 'list', items: [line.slice(2)] });
    } else if (line.startsWith('| ')) {
      const cells = line.replace(/^\|\s*|\s*\|$/g, '').split(/\s*\|\s*/);
      const last = page.parts.at(-1);
      if (last?.type === 'table') last.rows.push(cells);
      else page.parts.push({ type: 'table', head: cells, rows: [] });
    } else page.parts.push({ type: 'p', text: line });
  }
  return pages;
}

export const VAR_SAMPLE = { Float: 'speed', Bool: 'hasKey', Vec2: 'checkpoint', String: 'nextScene', Entity: 'target' };
export const LIST_SAMPLE = { Float: 'scores', Vec2: 'waypoints', String: 'items', Entity: 'enemies' };
const VAR_TYPE = { Float: 'float', Bool: 'bool', Vec2: 'vec2', String: 'string', Entity: 'entity' };
export const TYPED = /^(var\.(?:get|set)|list\.[a-zA-Z]+?)(Float|Bool|Vec2|String|Entity)$/;

/** A graph holding one node, for its portrait. */
export function singleNode(kind) {
  const m = TYPED.exec(kind);
  const list = m && m[1].startsWith('list.');
  const name = m && (list ? LIST_SAMPLE : VAR_SAMPLE)[m[2]];
  const lines = m
    ? [`var ${name} ${VAR_TYPE[m[2]]}${list ? '[]' : ''}`, `n = ${kind}:${name}`]
    : [`n = ${kind}`];
  return parseGraph(lines, kind);
}
