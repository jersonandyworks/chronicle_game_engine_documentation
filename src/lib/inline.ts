import { BASE } from './content';

/** Prefix internal doc links with the configured basePath (empty by default). */
export function inlineHtml(html: string): string {
  return BASE ? html.replace(/href="\/docs/g, `href="${BASE}/docs`) : html;
}
