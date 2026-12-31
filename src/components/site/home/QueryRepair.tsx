'use client';

import { useEffect, useRef, useState } from 'react';
import { ButtonLink } from '../Button';
import { Place } from '../stage/Place';

const ARTICLE = '/blog/pgvector-hnsw-index-not-used';
const CODE = 'https://github.com/sevastijan/code-with-seb-blog/tree/main/labs/pgvector-hnsw';

/** Milliseconds measured in the article, with the bad line and without it. */
const SLOW = 77;
const FAST = 1;
/** The times are replayed this many times slower, so that the eye can compare them. */
const REPLAY = 26;
/** Shortest replay in milliseconds, because a shorter one looks like a jump. */
const SHORTEST = 120;

/** A real query with one line that ruins it. The visitor takes the line out, and the chrome bracket replays the time. */
export function QueryRepair() {
  const [broken, setBroken] = useState(true);
  const [seen, setSeen] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const runner = useRef<HTMLDivElement>(null);
  const time = broken ? SLOW : FAST;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), {
      threshold: 1,
    });
    observer.observe(track.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!seen) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The distance is the time: the slow query crosses the screen, the fast one hardly moves.
    const run = runner.current!.animate([{ width: '0%' }, { width: `${(time / SLOW) * 100}%` }], {
      duration: calm ? 0 : Math.max(SHORTEST, time * REPLAY),
      fill: 'forwards',
    });
    return () => run.cancel();
  }, [seen, time]);

  return (
    <section id="repair" data-dark="1">
      <h2>One line ruins this query.</h2>
      <pre>
        <code>
          <span>SELECT id FROM items</span>
          <span>ORDER BY</span>
          <span> embedding &lt;=&gt; $1</span>
          <button
            type="button"
            className={broken ? 'line' : 'line out'}
            onClick={() => setBroken(!broken)}
          >
            <span> , id</span>
            <em>{broken ? 'Take it out' : 'Put it back'}</em>
          </button>
          <span>LIMIT 10;</span>
        </code>
      </pre>
      <div className={broken ? 'track' : 'track fast'} ref={track} aria-hidden="true">
        <div className="runner" ref={runner}>
          <Place half="b" turn={-0.45} />
        </div>
      </div>
      <p className="time" aria-live="polite">
        <strong>{time} ms</strong>
        {broken ? 'Postgres reads all 100,000 rows.' : 'Postgres walks the index and reads 10.'}
      </p>
      <div className="go">
        <ButtonLink href={ARTICLE}>Read why</ButtonLink>
        <ButtonLink href={CODE} kind="quiet">
          Run it yourself
        </ButtonLink>
      </div>
    </section>
  );
}
