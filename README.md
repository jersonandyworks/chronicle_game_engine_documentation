# raylib game dev docs

A Next.js (App Router, TypeScript, static export) documentation site for the raylib 2D game engine,
the 2D editor, and the `scaffold.sh` tooling. It is built from the hand-written HTML / Markdown / C++
documents in `../docs` and `../raylib2DEditor/docs`.

```bash
npm install
npm run dev          # http://localhost:3000
npm run build        # static site in ./out  (deploy anywhere)
npx serve out        # preview the build
```

Subpath hosting: `NEXT_PUBLIC_BASE_PATH=/docs-site npm run build`.

## How it is put together

| Piece | Where |
| --- | --- |
| Source -> site mapping (categories, topics, pages, de-duplication cuts) | `scripts/manifest.mjs` |
| HTML -> block converter (callouts, step badges, filename code bars, tables, tabs ...) | `scripts/lib/convert.mjs` |
| Importer: resolves links, writes `content/` and `public/search-index.json` | `scripts/import-docs.mjs` |
| Generated content (committed, one JSON per topic) | `content/` |
| Block renderers (React, server components) | `src/components/blocks/` |
| Design tokens + components lifted from the source docs | `src/app/globals.css` |
| Search (MiniSearch, category + page-type filters, `/` or Ctrl+K) | `src/components/Search.tsx` |

### Adding or updating a document

1. Drop the new `.html` / `.md` file next to the others.
2. Add it (or one of its tabs) to a topic in `scripts/manifest.mjs`.
3. `npm run import` then `npm run build`.

The importer prints a warning for every unresolved link or unrecognised element.

### Blueprint docs

The Blueprint node reference and example games are not imported from HTML. They are written in
`sources/blueprint/` (one entry per node in `nodes/*.txt`, the games in `pages/*.txt`) and turned
into topics by `scripts/lib/blueprint.mjs` during `npm run import`.

The pictures in `public/blueprint/` come from the editor's own Blueprint image export, and every
example graph is compiled with the editor's compiler. After changing a graph, or after nodes change
in the editor:

```bash
cmake -S ../raylib2DEditor -B ../raylib2DEditor/build-tests -DEDITOR_BUILD_TESTS=ON
cmake --build ../raylib2DEditor/build-tests -j2 --target gl_tests
npm run shots && npm run import && npm run build
```

`npm run import` fails if a node has no documentation, or the docs name a node or pin that no longer exists.

## Navigation

* **Sidebar**: 5 categories -> 25 topics -> pages (the source docs' tabs / phases become pages).
* **Topic overview**: hero, "read this first" notes and a card per page with its section list.
* **On this page**: sticky table of contents with scroll-spy.
* **Search**: full text over every section and every code identifier; filter by **category** and by
  **page type** (guide, tutorial, editor authoring, API reference, under the hood, build it yourself ...).

## What was de-duplicated

| Source | Decision |
| --- | --- |
| `docs/lightology-doc.html` | Dropped: older, 2-tab copy; every paragraph and code block is in `raylib2DEditor/docs/lightology-doc.html` (3 tabs). |
| `docs/PONDS - raylibeditor/buttons-states-doc.html` | Dropped: older copy of phase 1; fully contained in `raylib2DEditor/docs/buttons-states-doc.html`. |
| `docs/*.pdf` (5 files) | Not imported: print renditions of the matching `.html` files. |
| `docs/scaffold-command.html` section 5 | The physics concepts (what gets attached, stepping modes, design pillars, engine files, polygon colliders) re-told the *2D physics engine* topic. Replaced by a cross-link; the flag table and examples stay with the command reference. |
| `entity-docs.html` + `tileapi-doc.html` | Merged into one **Tiles** topic (same helpers, two views); the unrelated "Adding new properties in the Inspector" tab became its own topic under *Extending the editor*. |
| Per-file heroes, tables of contents, tab bars, footers | Replaced by the site chrome (hero, sidebar, on-this-page rail). |
| `light-helpers-usage.cpp`, `particle-helpers-usage.cpp` | Kept as "Example code" pages of the Lightology and Particles topics. |

Everything else was checked for overlap (exact and fuzzy, paragraph and code-block level) and found to be
complementary, so it is kept as written.
