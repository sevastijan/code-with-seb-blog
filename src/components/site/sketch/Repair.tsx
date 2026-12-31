'use client';

import { useEffect, useRef, useState } from 'react';
import { ButtonLink } from '../Button';
import { Place } from '../stage/Place';

const CODE = 'https://github.com/sevastijan/code-with-seb-blog/tree/main/labs/pgvector-hnsw';
/** The measured times are shown this many times slower, so that the eye can compare them. */
const SLOWER = 26;
/** Milliseconds of the broken query, the full width of the track. */
const SLOWEST = 77;

/** A real query with one line that ruins it. The visitor takes the line out, and the chrome bracket shows the time. */
export function Repair() {
  const [broken, setBroken] = useState(true);
  const [run, setRun] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const time = broken ? SLOWEST : 1;

  useEffect(() => {
    const runner = track.current!.querySelector<HTMLElement>('.runner')!;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The distance is the time: the slow query crosses the screen, the fast one hardly moves.
    const animation = runner.animate([{ width: '0%' }, { width: `${(time / SLOWEST) * 100}%` }], {
      duration: calm ? 0 : Math.max(120, time * SLOWER),
      fill: 'forwards',
      delay: calm ? 0 : 250,
    });
    return () => animation.cancel();
  }, [run, time]);

  /** Takes the bad line out or puts it back, then runs the query again. */
  const toggle = () => {
    setBroken(!broken);
    setRun(run + 1);
  };

  return (
    <section id="proof" className="repair" data-dark="1">
      <h2>One line ruins this query.</h2>
      <pre>
        <code>
          <span>SELECT id FROM items</span>
          <span>ORDER BY</span>
          <span> embedding &lt;=&gt; $1</span>
          <button type="button" className={broken ? 'bad' : 'bad out'} onClick={toggle}>
            <span> , id</span>
            <em>{broken ? 'Take it out' : 'Put it back'}</em>
          </button>
          <span>LIMIT 10;</span>
        </code>
      </pre>
      <div className={`track ${broken ? '' : 'fast'}`} ref={track}>
        <div className="runner">
          <Place half="b" turn={-0.45} />
        </div>
      </div>
      <p className="time" aria-live="polite">
        <strong>{time} ms</strong>
        {broken ? 'Postgres reads all 100,000 rows.' : 'Postgres walks the index and reads 10.'}
      </p>
      <div className="go">
        <ButtonLink href="/blog/pgvector-hnsw-index-not-used">Read why</ButtonLink>
        <ButtonLink href={CODE} kind="quiet">
          Run it yourself
        </ButtonLink>
      </div>
    </section>
  );
}
