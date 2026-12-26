// Content manifest: how the scanned source documents are organised into the site.
//
//   categories  - the top-level groups (sidebar sections + the search "category" filter)
//   topics      - one per sidebar entry; each topic is made of one or more *pages*
//   page        - { src, tab, slug, title, kind }  -> one tab/phase/whole-file of a source doc
//   cut         - optional transforms applied to a page's blocks (de-duplication)
//
// Source paths are relative to the repository root (the parent of this project).
//
// DUPLICATES that are intentionally NOT imported (see README "What was de-duplicated"):
//   docs/lightology-doc.html                         superseded by raylib2DEditor/docs/lightology-doc.html
//   docs/PONDS - raylibeditor/buttons-states-doc.html superseded by raylib2DEditor/docs/buttons-states-doc.html
//   docs/*.pdf                                       print renditions of the .html files above

export const KINDS = {
  guide: 'Guide',
  tutorial: 'Tutorial',
  authoring: 'Editor authoring',
  reference: 'API reference',
  internals: 'Under the hood',
  build: 'Build it yourself',
  example: 'Example code',
  design: 'Design notes',
};

export const categories = [
  {
    id: 'getting-started',
    title: 'Getting started',
    blurb: 'Install the toolchain, create a project, ship to a phone.',
    icon: '🚀',
  },
  {
    id: 'engine',
    title: 'Engine systems',
    blurb: 'Pure-data engine modules you attach to entities from the command line.',
    icon: '⚙️',
  },
  {
    id: 'scripting',
    title: 'Scripting helpers',
    blurb: 'The runtime API you call from entity and scene scripts, with the editor workflow behind each one.',
    icon: '🧩',
  },
  {
    id: 'blueprint',
    title: 'Blueprint visual scripting',
    blurb: 'Script entities by wiring nodes instead of writing C++.',
    icon: '🔷',
  },
  {
    id: 'blueprint-nodes',
    title: 'Blueprint node reference',
    blurb: 'One page per node: pins, behaviour and an example with connected nodes.',
    icon: '🔌',
  },
  {
    id: 'blueprint-games',
    title: 'Blueprint example games',
    blurb: 'A simple platformer and a tower defence, built with nodes.',
    icon: '🎮',
  },
  {
    id: 'editor-dev',
    title: 'Extending the editor',
    blurb: 'Step-by-step tutorials for adding features to the 2D editor itself.',
    icon: '🛠️',
  },
  {
    id: 'design',
    title: 'Design notes',
    blurb: 'Proposals, roadmaps, implementation briefs and game-design write-ups.',
    icon: '📐',
  },
];

const ED = 'raylib2DEditor/docs/';
const GL = 'docs/';

/** convenience: page spec */
const P = (src, tab, slug, title, kind, extra = {}) => ({ src, tab, slug, title, kind, ...extra });

export const topics = [
  // ------------------------------------------------------------------ getting started
  {
    slug: 'raylib-setup',
    title: 'Global build command (rl)',
    category: 'getting-started',
    summary: 'One short command to compile and run any raylib C++ file from any folder on Linux, plus VS Code tasks.',
    pages: [P(GL + 'raylib-global-setup.html', 'index', 'guide', 'Linux setup guide', 'guide')],
  },
  {
    slug: 'editor-install',
    title: 'Install & run the 2D Editor',
    category: 'getting-started',
    summary: 'Prerequisites, system packages, building raylib and the editor, running the tests and VS Code buttons.',
    pages: [P(ED + 'install.html', 'index', 'guide', 'Install & run guide', 'guide')],
  },
  {
    slug: 'scaffold',
    title: 'scaffold.sh project generator',
    category: 'getting-started',
    summary: 'Create a modular raylib game, generate animated entities, and attach physics from one script.',
    pages: [
      P(GL + 'scaffold-command.html', 'index', 'guide', 'Command guide', 'guide', {
        cut: [
          {
            // Physics concepts live in the Physics engine topic; keep only the command reference here.
            sections: [/^What gets attached$/i, /^Two stepping modes$/i, /^Design pillars$/i, /^Engine files$/i, /^Polygon colliders/i],
            replaceWith: {
              kind: 'tip',
              title: 'Where the physics details went',
              html:
                'The data model, the two stepping modes, the engine file map and the polygon-collider workflow are documented once, in the ' +
                '<a href="xref:physics">2D physics engine</a> topic ' +
                '(<a href="xref:physics/guide#4-two-ways-a-body-moves">two ways a body moves</a>, ' +
                '<a href="xref:physics/guide#7-polygon-colliders-the-exact-contour-workflow">polygon colliders</a>).',
            },
          },
        ],
      }),
    ],
  },
  {
    slug: 'android',
    title: 'Build & run on Android',
    category: 'getting-started',
    summary: 'The 02-texture-android project: NativeActivity, a CLI APK build, install on a device and VS Code one-click run.',
    pages: [P(GL + '02-texture-android.html', 'index', 'guide', 'Android build guide', 'guide')],
  },

  // ------------------------------------------------------------------ engine systems
  {
    slug: 'physics',
    title: '2D physics engine',
    category: 'engine',
    summary: 'Render-agnostic rigid bodies, colliders and a fixed-step world, attached with --add-rigidbody.',
    pages: [P(GL + 'physics-engine.html', 'index', 'guide', 'Physics guide', 'guide')],
  },
  {
    slug: 'enemy-controller',
    title: '2D enemy controller',
    category: 'engine',
    summary: 'Patrol, wander, sensor, chase and swarm brains for enemies, applied with --make-enemy.',
    pages: [P(GL + 'enemy-controller.html', 'index', 'guide', 'Enemy controller guide', 'guide')],
  },

  // ------------------------------------------------------------------ scripting helpers
  {
    slug: 'scene-helpers',
    title: 'Scene helper functions',
    category: 'scripting',
    summary: 'Every bare-call helper a script gets: camera shake, scene routing, entity and button lookup, align, logging.',
    pages: [P(ED + 'scenes-doc.html', 'index', 'reference', 'Scene helpers reference', 'reference')],
  },
  {
    slug: 'assets',
    title: 'getAsset() — textures',
    category: 'scripting',
    summary: 'Load, position, tint, crop, tile and animate your own textures from the shared cache.',
    pages: [
      P(ED + 'getasset-doc.html', 'tab-guide', 'reference', 'Reference guide', 'reference'),
      P(ED + 'getasset-doc.html', 'tab-dungeon', 'dungeon-tutorial', 'Tutorial: DungeonScene.cpp', 'tutorial'),
    ],
  },
  {
    slug: 'camera',
    title: 'Camera follow',
    category: 'scripting',
    summary: 'A scene camera that follows an entity: five modes, limits, zoom, shake and a script API.',
    pages: [
      P(ED + 'camera-doc.html', 'tab-impl', 'tutorial', 'Tutorial', 'tutorial'),
      P(ED + 'camera-doc.html', 'tab-author', 'authoring', 'Authoring in the editor', 'authoring'),
      P(ED + 'camera-doc.html', 'tab-api', 'api', 'API reference', 'reference'),
      P(ED + 'camera-doc.html', 'tab-inside', 'internals', 'Under the hood', 'internals'),
    ],
  },
  {
    slug: 'sound',
    title: 'Sound — Audio & GameSound',
    category: 'scripting',
    summary: 'Drop a sound into a scene, then play, stop, fade and position it from code.',
    pages: [
      P(ED + 'sound-doc.html', 'tab-impl', 'tutorial', 'Implementation of the helper', 'tutorial'),
      P(ED + 'sound-doc.html', 'tab-author', 'authoring', 'Authoring sounds in the editor', 'authoring'),
      P(ED + 'sound-doc.html', 'tab-api', 'api', 'API reference', 'reference'),
      P(ED + 'sound-doc.html', 'tab-inside', 'internals', 'Under the hood', 'internals'),
    ],
  },
  {
    slug: 'particles',
    title: 'Particles & ParticleFx',
    category: 'scripting',
    summary: 'Drive authored emitters, spawn one-shot effects and use the preset library from scripts.',
    pages: [
      P(ED + 'particle-system-doc.html', 'tab-tut', 'tutorial', 'Tutorial', 'tutorial'),
      P(ED + 'particle-system-doc.html', 'tab-cook', 'recipes', 'Recipes', 'tutorial'),
      P(ED + 'particle-system-doc.html', 'tab-presets', 'presets', 'Preset library', 'reference'),
      P(ED + 'particle-system-doc.html', 'tab-api', 'api', 'API reference', 'reference'),
      P(ED + 'particle-system-doc.html', 'tab-inside', 'internals', 'Under the hood', 'internals'),
      { src: ED + 'particle-helpers-usage.cpp', slug: 'example', title: 'Helper usage example (.cpp)', kind: 'example', raw: 'cpp' },
    ],
  },
  {
    slug: 'lightology',
    title: 'Lightology — lights & assets',
    category: 'scripting',
    summary: 'Script point/spot lights and the ambient environment; build the spot light and 2D shadows yourself.',
    pages: [
      P(ED + 'lightology-doc.html', 'tab-scripting', 'scripting', 'Scripting guide', 'tutorial'),
      { src: ED + 'light-helpers-usage.cpp', slug: 'example', title: 'Helper usage example (.cpp)', kind: 'example', raw: 'cpp' },
      P(ED + 'lightology-doc.html', 'tab-spot', 'build-spot-light', 'Build a spot light', 'build'),
      P(ED + 'lightology-doc.html', 'tab-shadows', 'build-shadows', 'Build 2D shadow casting', 'build'),
    ],
  },
  {
    slug: 'tiles',
    title: 'Tiles — collision & TileApi',
    category: 'scripting',
    heading: 'Tile collision, hit reporting and the TileApi helpers',
    leadFrom: ED + 'entity-docs.html',
    summary: 'Walk, slide, break and burn: the baked tile queries, movement helpers and hit reporting.',
    pages: [
      P(ED + 'entity-docs.html', 'tab-usage', 'scripting-guide', 'Scripting guide', 'tutorial'),
      P(ED + 'entity-docs.html', 'tab-damage', 'damage-tiles', 'Damage tiles', 'tutorial'),
      P(ED + 'tileapi-doc.html', 'tab-impl', 'tileapi-walkthrough', 'TileApi walkthrough', 'tutorial'),
      P(ED + 'tileapi-doc.html', 'tab-author', 'authoring', 'Authoring tiles in the editor', 'authoring'),
      P(ED + 'tileapi-doc.html', 'tab-api', 'api', 'API reference', 'reference'),
      P(ED + 'tileapi-doc.html', 'tab-inside', 'internals', 'Under the hood', 'internals'),
      P(ED + 'entity-docs.html', 'tab-build', 'build-tile-helpers', 'Build the tile helpers', 'build'),
    ],
  },
  {
    slug: 'roads',
    title: 'Roads & Entity::travel',
    category: 'scripting',
    summary: 'Grouped road textures, the Curve tool, and moving entities along a road by name.',
    pages: [
      P(ED + 'road-docs.html', 'tab-impl', 'tutorial', 'Tutorial', 'tutorial'),
      P(ED + 'road-docs.html', 'tab-author', 'authoring', 'Authoring in the editor', 'authoring'),
      P(ED + 'road-docs.html', 'tab-api', 'api', 'API reference', 'reference'),
      P(ED + 'road-docs.html', 'tab-inside', 'internals', 'Under the hood', 'internals'),
    ],
  },
  {
    slug: 'animation',
    title: 'Animation states',
    category: 'scripting',
    summary: 'Author sprite-sheet states in the editor and drive them with AnimationState::doAction().',
    pages: [
      P(ED + 'animation-states-doc.html', 'tab-impl', 'tutorial', 'Implementation of the helper', 'tutorial'),
      P(ED + 'animation-states-doc.html', 'tab-author', 'authoring', 'Authoring states in the editor', 'authoring'),
      P(ED + 'animation-states-doc.html', 'tab-many', 'many-instances', '30 turtles: many instances', 'tutorial'),
      P(ED + 'animation-states-doc.html', 'tab-swim', 'making-them-move', 'Making them move', 'tutorial'),
      P(ED + 'animation-states-doc.html', 'tab-api', 'api', 'API reference', 'reference'),
      P(ED + 'animation-states-doc.html', 'tab-inside', 'internals', 'Under the hood', 'internals'),
      P(ED + 'animation-states-doc.html', 'tab-build', 'build', 'Build it yourself', 'build'),
    ],
  },
  {
    slug: 'button-states',
    title: 'Button states',
    category: 'scripting',
    summary: 'Hover / pressed / release effects on buttons, driven from the inspector or from code.',
    pages: [
      P(ED + 'buttons-states-doc.html', 'helpers', 'helpers', 'Driving a button from code', 'reference'),
      P(ED + 'buttons-states-doc.html', 'phase1', 'build-phase-1', 'Phase 1: data & renderer', 'build'),
      P(ED + 'buttons-states-doc.html', 'phase2', 'build-phase-2', 'Phase 2: modal & tab bar', 'build'),
      P(ED + 'buttons-states-doc.html', 'phase3', 'build-phase-3', 'Phase 3: preview grid & glow', 'build'),
    ],
  },

  // ------------------------------------------------------------------ extending the editor
  {
    slug: 'button-scripts',
    title: 'Attach & detach a button script',
    category: 'editor-dev',
    summary: 'A slow, friendly walkthrough: give every button a script slot and wire the menu.',
    pages: [P(ED + 'attach-detach-script-tutorial.html', 'index', 'tutorial', 'Beginner tutorial', 'tutorial')],
  },
  {
    slug: 'transform-drag',
    title: 'Move while in Transform / Rotate',
    category: 'editor-dev',
    summary: 'How the Scene View decides what a press means, and the one-block change that lets you drag in any tool.',
    pages: [P(ED + 'move-in-transform-rotate-tutorial.html', 'index', 'tutorial', 'Beginner tutorial', 'tutorial')],
  },
  {
    slug: 'inspector-properties',
    title: 'Adding Inspector properties',
    category: 'editor-dev',
    summary: 'The seven places a property lives, with recipes for buttons, checkboxes, number fields and sliders.',
    leadFrom: ED + 'entity-docs.html',
    pages: [P(ED + 'entity-docs.html', 'tab-props', 'guide', 'Adding new properties in the Inspector', 'build')],
  },

  // ------------------------------------------------------------------ design notes
  {
    slug: 'roguelite-battle',
    title: 'Roguelite battle system',
    category: 'design',
    summary: 'Phase-by-phase design for a roguelite combat loop, damage pipeline, AI and meta-progression.',
    pages: [P(ED + 'rouglite-game-mechanics.html', 'index', 'guide', 'Design & development guide', 'design')],
  },
  {
    slug: 'tile-select-proposal',
    title: 'Tile select tool proposal',
    category: 'design',
    summary: 'Tool strip, marquee select and tooltips for the Tile Map editor (implemented).',
    pages: [P(ED + 'tile-select-tool-proposal.md', 'index', 'proposal', 'Proposal', 'design')],
  },
  {
    slug: 'auto-slice-proposal',
    title: 'Tileset auto-slice proposal',
    category: 'design',
    summary: 'Auto-slice an imported tileset and stamp sprites at their true size (implemented).',
    pages: [P(ED + 'auto-slice-and-entity-import-proposal.md', 'index', 'proposal', 'Proposal', 'design')],
  },
  {
    slug: 'button-state-roadmap',
    title: 'Button state matrix roadmap',
    category: 'design',
    summary: 'Dependency-ordered phases for the button state matrix and effect editor.',
    pages: [P(ED + 'button-state-matrix-roadmap.md', 'index', 'roadmap', 'Roadmap', 'design')],
  },
  {
    slug: 'camera-follow-brief',
    title: 'Camera follow — implementation brief',
    category: 'design',
    summary: 'The cold-start brief used to implement the camera follow feature.',
    pages: [P(ED + 'prompts/camera-follow-implementation-prompt.md', 'index', 'brief', 'Implementation brief', 'design')],
  },
  {
    slug: 'mobile-screens-brief',
    title: 'Mobile screens — implementation brief',
    category: 'design',
    summary: 'The cold-start brief for mobile screen presets and the orientation lock.',
    pages: [P(ED + 'prompts/mobile-screens-implementation-prompt.md', 'index', 'brief', 'Implementation brief', 'design')],
  },
];
