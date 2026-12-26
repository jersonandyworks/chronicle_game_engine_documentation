#!/usr/bin/env node
// Regenerate the Blueprint pictures (public/blueprint) and the node list
// (sources/blueprint/nodes.json). Needs a built editor test tree and a display.
//
//   npm run shots
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseGraph, readNodeDocs, readPages, singleNode } from './lib/blueprint-spec.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const editor = process.env.EDITOR_DIR || path.join(root, '..', 'raylib2DEditor');
const src = path.join(root, 'sources', 'blueprint');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-shots-'));
const bin = path.join(work, 'bp-shots');
const shots = path.join(work, 'png');
fs.mkdirSync(path.join(work, 'blueprints'));
fs.mkdirSync(shots);

execFileSync(path.join(root, 'tools', 'bp-shots', 'build.sh'), [bin], { stdio: 'inherit', env: { ...process.env, EDITOR_DIR: editor } });
execFileSync(bin, ['--dump', path.join(src, 'nodes.json')], { stdio: 'inherit' });

const put = (name, bp) => fs.writeFileSync(path.join(work, 'blueprints', `${name}.bp`), JSON.stringify(bp));
for (const [kind, e] of readNodeDocs(path.join(src, 'nodes'))) {
  put(`node-${kind}`, singleNode(kind));
  put(`use-${kind}`, parseGraph(e.graph, kind));
}
for (const file of fs.readdirSync(path.join(src, 'pages')))
  for (const page of readPages(path.join(src, 'pages', file)))
    for (const part of page.parts) if (part.type === 'graph') put(`game-${part.name}`, parseGraph(part.lines, part.name));

execFileSync(bin, [work, shots, path.join(editor, '_assets', 'fonts', 'Montserrat', 'Montserrat-Regular.ttf')], { stdio: 'inherit' });

const dest = path.join(root, 'public', 'blueprint');
fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(shots, dest, { recursive: true });
console.log(`pictures written to ${dest}; generated C++ left in ${work}`);
