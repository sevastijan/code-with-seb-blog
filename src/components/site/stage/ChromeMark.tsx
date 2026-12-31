'use client';

import { useEffect, useRef } from 'react';

/** Marks the entry nearest to the reading line in each list, because the chrome bracket flies to it. */
function followRows(root: HTMLElement): () => void {
  const lists = [...root.querySelectorAll('.rows')].map((list) => [
    ...list.querySelectorAll<HTMLElement>('[data-half="b"]'),
  ]);
  const update = () => {
    const line = innerHeight * 0.42;
    for (const places of lists) {
      const distances = places.map((place) => {
        const { top, bottom } = place.parentElement!.getBoundingClientRect();
        return top > line ? top - line : Math.max(0, line - bottom);
      });
      const nearest = distances.indexOf(Math.min(...distances));
      places.forEach((place, i) => place.classList.toggle('on', i === nearest));
    }
  };
  update();
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  return () => {
    removeEventListener('scroll', update);
    removeEventListener('resize', update);
  };
}

/** The chrome mark behind a page. The page works without it when the browser has no WebGL. */
export function ChromeMark() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current!;
    const root = element.closest<HTMLElement>('.stage-page')!;
    const stopFollowing = followRows(root);
    let dispose = () => {};
    let gone = false;

    import('./stage')
      .then(({ ChromeStage }) => {
        if (gone) return;
        const stage = new ChromeStage({
          canvas: element,
          sections: [...root.querySelectorAll<HTMLElement>('main > section')],
          onNight: (night) => root.classList.toggle('dark', night),
        });
        dispose = () => stage.dispose();
        const hero = root.querySelector<HTMLElement>('main > section:first-child [data-half="s"]');
        if (hero) stage.grab(hero);
      })
      .catch((error) => {
        console.warn('The chrome mark did not start', error);
        root.classList.add('flat');
      });

    return () => {
      gone = true;
      stopFollowing();
      dispose();
    };
  }, []);

  return <canvas ref={canvas} className="stage" aria-hidden="true" />;
}
