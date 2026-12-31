interface Point {
  x: number;
  y: number;
}

/** A pair of brackets; `lock` runs from 0 (apart) to 1 (the mark). */
interface Pair extends Point {
  lock: number;
}

type Rgb = [number, number, number];

const REST: Rgb = [63, 65, 74];
const LIT: Rgb = [244, 245, 248];
/** How far each bracket stands from its locked place, in units of the 15 by 26 mark. */
const APART: Point = { x: 9.5, y: 3.5 };
/** Share of the distance left to the goal that a pair covers in one frame. */
const CLOSING = 0.24;
const OPENING = 0.07;

const mix = (t: number) => `rgb(${REST.map((c, i) => Math.round(c + (LIT[i] - c) * t)).join()})`;
const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * Draws the field and follows the pointer. Without a pointer, the scroll moves the spot across the field.
 * @returns Function that stops the field and removes its listeners.
 */
export function startBracketField(canvas: HTMLCanvasElement): () => void {
  const pen = canvas.getContext('2d');
  if (!pen) return () => {};

  const open = new Path2D('M15 0L0 7L0 12L15 19L15 14L5.357 9.5L15 5Z');
  const shut = new Path2D('M0 7L15 14L15 19L0 26L0 21L9.643 16.5L0 12Z');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stop = new AbortController();
  let pairs: Pair[] = [];
  let size = { width: 0, height: 0, scale: 1, reach: 150 };
  let pointer: Point | null = null;
  let frame = 0;

  /** Asks for one frame, never more than one at a time. */
  const wake = () => {
    frame ||= requestAnimationFrame(draw);
  };

  /** Builds the grid again, so that it always fills the row. */
  function layout() {
    const { width, height } = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio, 2);
    const columns = Math.max(5, Math.round(width / (width < 700 ? 64 : 92)));
    const step = width / columns;
    const rows = Math.max(4, Math.round(height / (step * 0.86)));

    canvas.width = width * ratio;
    canvas.height = height * ratio;
    pen!.setTransform(ratio, 0, 0, ratio, 0, 0);
    size = { width, height, scale: step / 50, reach: Math.max(150, width * 0.17) };
    pairs = Array.from({ length: columns * rows }, (_, i) => ({
      x: ((i % columns) + 0.5) * step,
      y: (Math.floor(i / columns) + 0.5) * (height / rows),
      lock: 0,
    }));
    wake();
  }

  /** The point that pulls the pairs together. */
  function spot(): Point {
    if (pointer) return pointer;
    const box = canvas.getBoundingClientRect();
    const seen = Math.min(1, Math.max(0, (innerHeight - box.top) / (innerHeight + box.height)));
    return { x: size.width * (still ? 0.7 : seen * 1.5 - 0.15), y: size.height / 2 };
  }

  /** Fills one bracket, moved away from its locked place. */
  function bracket(path: Path2D, dx: number, dy: number) {
    pen!.translate(dx, dy);
    pen!.fill(path);
    pen!.translate(-dx, -dy);
  }

  /** Moves every pair towards its goal and draws the field. Sleeps when nothing moves. */
  function draw() {
    frame = 0;
    const { x, y } = spot();
    let moving = false;
    pen!.clearRect(0, 0, size.width, size.height);

    for (const pair of pairs) {
      const near = Math.max(0, 1 - Math.hypot(pair.x - x, pair.y - y) / size.reach);
      const goal = Math.min(1, near * 1.9);
      const speed = still ? 1 : goal > pair.lock ? CLOSING : OPENING;
      pair.lock += (goal - pair.lock) * speed;
      moving ||= Math.abs(goal - pair.lock) > 0.004;

      const away = 1 - ease(pair.lock);
      const scale = size.scale * (1 + 0.22 * pair.lock);
      pen!.save();
      pen!.translate(pair.x, pair.y);
      pen!.scale(scale, scale);
      pen!.translate(-7.5, -13);
      pen!.fillStyle = mix(pair.lock);
      bracket(open, -APART.x * away, APART.y * away);
      bracket(shut, APART.x * away, -APART.y * away);
      pen!.restore();
    }
    if (moving) wake();
  }

  /** Follows the pointer inside the field. */
  function follow(event: PointerEvent) {
    const box = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
    wake();
  }

  /** Gives the field back to the scroll. */
  function release() {
    pointer = null;
    wake();
  }

  const { signal } = stop;
  canvas.addEventListener('pointermove', follow, { signal });
  canvas.addEventListener('pointerdown', follow, { signal });
  canvas.addEventListener('pointerleave', release, { signal });
  canvas.addEventListener('pointercancel', release, { signal });
  addEventListener('scroll', wake, { signal, passive: true });
  const observer = new ResizeObserver(layout);
  observer.observe(canvas);

  return () => {
    stop.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}
