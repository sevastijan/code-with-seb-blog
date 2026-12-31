import type { ReactNode } from 'react';
import { Place } from '../stage/Place';

interface PageHeroProps {
  title: string;
  lead: string;
  /** Buttons under the lead. */
  children?: ReactNode;
}

/** Titles longer than this need a smaller size to fit one screen. */
const LONG_TITLE = 30;

/** Opening screen of a page, with the whole mark cropped by its right edge. */
export function PageHero({ title, lead, children }: PageHeroProps) {
  return (
    <section className="page-hero">
      <Place half="s" turn={-0.3} />
      <div className="words">
        <h1 className={title.length > LONG_TITLE ? 'long' : undefined}>{title}</h1>
        <p>{lead}</p>
        {children && <div className="go">{children}</div>}
      </div>
    </section>
  );
}
