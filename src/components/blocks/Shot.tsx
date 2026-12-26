'use client';
import { useState } from 'react';

type Props = { id?: string; src: string; alt: string; caption?: string; width: number; height: number };

/** An editor screenshot: fitted to the column, or at the editor's own size with scrolling. */
export function Shot({ id, src, alt, caption, width, height }: Props) {
  const [full, setFull] = useState(false);
  return (
    <figure className={`shot${full ? ' shot-full' : ''}`} id={id}>
      <div className="shot-frame">
        <a href={src} target="_blank" rel="noreferrer" title="Open the image in a new tab">
          <img src={src} alt={alt} width={width} height={height} loading="lazy" />
        </a>
      </div>
      <figcaption>
        {caption && <span>{caption}</span>}
        <button type="button" className="shot-zoom" aria-pressed={full} onClick={() => setFull(!full)}>
          {full ? 'Fit to page' : '100% size'}
        </button>
      </figcaption>
    </figure>
  );
}
