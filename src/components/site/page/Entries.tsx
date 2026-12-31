import type { ReactNode } from 'react';
import type { Note, Offer } from '@/content/service-pages/types';
import { Place } from '../stage/Place';

interface EntriesProps {
  id?: string;
  title: string;
  lead?: string;
  children: ReactNode;
}

/** Large entries under one heading. The chrome bracket points at the one being read. */
export function Entries({ id, title, lead, children }: EntriesProps) {
  return (
    <section id={id} className="rows">
      <h2>{title}</h2>
      {lead && <p className="rows-lead">{lead}</p>}
      {children}
    </section>
  );
}

/** One entry: its name beside what there is to say about it. */
export function Entry({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="entry">
      <Place half="b" turn={-0.45} />
      <h3>{title}</h3>
      <div>{children}</div>
    </article>
  );
}

/** An entry that says for whom the offer is and how long it takes. */
export function OfferEntry({ title, text, facts }: Offer) {
  return (
    <Entry title={title}>
      <p>{text}</p>
      <dl>
        {Object.entries(facts).map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </Entry>
  );
}

/** The way the work goes, step by step, as the last entry of a list. */
export function Steps({ steps }: { steps: Note[] }) {
  return (
    <div className="entry steps">
      <Place half="b" turn={-0.45} />
      <h3>How it goes</h3>
      <ol>
        {steps.map(({ title, text }) => (
          <li key={title}>
            <h4>{title}</h4>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
