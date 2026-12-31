import type { Note } from '@/content/service-pages/types';
import { Place } from '../stage/Place';

/** Short notes on a dark page, beside the whole mark. */
export function NightNotes({ title, notes }: { title: string; notes: Note[] }) {
  return (
    <section className="split" data-dark="1">
      <div className="beside">
        <Place half="s" turn={0.35} />
      </div>
      <div className="list">
        <h2 className="long">{title}</h2>
        {notes.map((note) => (
          <article className="night-note" key={note.title}>
            <h3>{note.title}</h3>
            <p>{note.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
