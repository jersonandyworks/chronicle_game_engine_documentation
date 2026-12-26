import { inlineHtml } from '@/lib/inline';
import type { ElementType } from 'react';

/** Render sanitised inline HTML produced by the importer. */
export function Html({
  html,
  as: Tag = 'span',
  className,
  id,
}: {
  html: string;
  as?: ElementType;
  className?: string;
  id?: string;
}) {
  return <Tag className={className} id={id} dangerouslySetInnerHTML={{ __html: inlineHtml(html) }} />;
}
