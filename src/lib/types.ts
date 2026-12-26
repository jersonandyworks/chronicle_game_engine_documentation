// Block vocabulary produced by scripts/lib/convert.mjs and rendered by components/blocks.

export type Inline = string; // sanitised inline HTML (code, strong, em, a, kbd, span.s-*)

export type Cell = {
  html?: Inline;
  blocks?: Block[];
  th?: boolean;
  cls?: string;
  colspan?: number;
  rowspan?: number;
};

export type ListItem = { html?: Inline; blocks?: Block[] };

export type CalloutKind = 'note' | 'tip' | 'warn' | 'ok' | 'err';

export type Block =
  | { type: 'heading'; level: 2 | 3 | 4; id: string; num?: string; meta?: string; html: Inline }
  | { type: 'p'; html: Inline; variant?: 'lead' | 'meta' | 'note'; id?: string }
  | { type: 'list'; ordered: boolean; items: ListItem[]; variant?: 'lines' | 'explain'; id?: string }
  | {
      type: 'code';
      lang?: string;
      filename?: string;
      fileNote?: string;
      startLine?: number;
      text: string;
      id?: string;
    }
  | { type: 'table'; head: Cell[][]; rows: Cell[][]; variant: 'api' | 'flow'; id?: string }
  | {
      type: 'callout';
      kind: CalloutKind;
      variant?: 'bug' | 'bad' | 'details';
      title?: Inline;
      blocks: Block[];
      id?: string;
    }
  | { type: 'diagram'; html: Inline; variant?: 'diagram' | 'tree' | 'flow' | 'pipeline'; id?: string }
  | { type: 'card'; variant: 'guide' | 'step' | 'recipe' | 'mechanic'; blocks: Block[]; id?: string }
  | { type: 'stephead'; html: Inline }
  | { type: 'image'; src: string; alt: string; caption?: string; width: number; height: number; id?: string }
  | { type: 'filetabs'; tabs: { id: string; label: string; tag?: string; blocks: Block[] }[] }
  | { type: 'hr' };

export type PageKind =
  | 'guide'
  | 'tutorial'
  | 'authoring'
  | 'reference'
  | 'internals'
  | 'build'
  | 'example'
  | 'design';

export type TocItem = { id: string; level: number; num?: string; text: string };

export type NavPage = {
  slug: string;
  title: string;
  sublabel?: string;
  kind: PageKind;
  toc: TocItem[];
};

export type NavTopic = {
  slug: string;
  title: string;
  category: string;
  summary: string;
  brand: string;
  brandDark: string;
  pages: NavPage[];
};

export type Category = {
  id: string;
  title: string;
  blurb: string;
  icon: string;
  topics: string[];
};

export type Site = {
  generatedAt: string;
  kinds: Record<PageKind, string>;
  categories: Category[];
  topics: NavTopic[];
};

export type TopicPage = {
  slug: string;
  title: string;
  sublabel?: string;
  kind: PageKind;
  sources: string[];
  blocks: Block[];
};

export type Topic = {
  slug: string;
  title: string;
  heading: Inline;
  category: string;
  summary: string;
  lead: Inline;
  badges: string[];
  brand: string;
  brandDark: string;
  preface: Block[];
  footer?: string;
  sources: string[];
  pages: TopicPage[];
};

export type SearchEntry = {
  id: number;
  topic: string;
  topicTitle: string;
  category: string;
  page: string;
  pageTitle: string;
  kind: PageKind;
  heading: string;
  anchor: string;
  text: string;
  symbols: string;
};
