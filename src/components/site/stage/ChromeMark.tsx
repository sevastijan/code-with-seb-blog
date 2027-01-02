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

/** Names of renderers that draw on the processor instead of a graphics card. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/**
 * Opens WebGL on the canvas, or returns null when the browser would have to draw without a graphics card.
 * Every frame would then block the page, so such a device gets pictures of the mark instead.
 */
function openGraphics(canvas: HTMLCanvasElement): WebGL2RenderingContext | null {
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: true,
  });
  if (!context) return null;

  // Chrome opens WebGL on the processor in spite of the flag above, so the name of the renderer decides.
  const info = context.getExtension('WEBGL_debug_renderer_info');
  const name = context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER);
  return SOFTWARE.test(String(name)) ? null : context;
}

/** The chrome mark behind a page. Without a graphics card its places show still pictures. */
export function ChromeMark() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current!;
    const root = element.closest<HTMLElement>('.stage-page')!;
    const context = openGraphics(element);
    if (!context) {
      root.classList.add('flat');
      return;
    }

    const stopFollowing = followRows(root);
    let dispose = () => {};
    let gone = false;

    import('./stage')
      .then(({ ChromeStage }) => {
        if (gone) return;
        const stage = new ChromeStage({
          canvas: element,
          context,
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
