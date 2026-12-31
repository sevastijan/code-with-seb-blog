import { ARM, FULL_HEIGHT, HALF_HEIGHT, type Side } from './geometry';

/** Where a half stands: position, size, distance from the middle of the mark and turn. */
export interface Pose {
  x: number;
  y: number;
  scale: number;
  arm: number;
  turn: number;
}

/** The view in pixels and the size of one pixel in world units. */
export interface View {
  width: number;
  height: number;
  unit: number;
}

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

/** Blends two poses. */
export function mixPoses(from: Pose, to: Pose, t: number): Pose {
  return {
    x: lerp(from.x, to.x, t),
    y: lerp(from.y, to.y, t),
    scale: lerp(from.scale, to.scale, t),
    arm: lerp(from.arm, to.arm, t),
    turn: lerp(from.turn, to.turn, t),
  };
}

/**
 * Reads where a half should stand in a section.
 * [data-half="s"] holds the whole mark, "a" holds "<" and "b" holds ">". With several "b", the one with class "on" counts.
 */
export function readPlace(section: HTMLElement, side: Side, view: View): Pose {
  const name = side > 0 ? 'a' : 'b';
  const own =
    section.querySelector<HTMLElement>(`[data-half="${name}"].on`) ??
    section.querySelector<HTMLElement>(`[data-half="${name}"]`);
  const place = own ?? section.querySelector<HTMLElement>('[data-half="s"]');

  if (!place) {
    // The section has no place for this half, so it waits outside the screen.
    return {
      x: -side * (view.width * view.unit * 0.5 + 4),
      y: 0,
      scale: 1,
      arm: 0,
      turn: side * 0.9,
    };
  }
  const box = place.getBoundingClientRect();
  return {
    x: (box.left + box.width / 2 - view.width / 2) * view.unit,
    y: (view.height / 2 - box.top - box.height / 2) * view.unit,
    scale: (box.height * view.unit) / (own ? HALF_HEIGHT : FULL_HEIGHT),
    arm: own ? 0 : ARM,
    turn: Number(place.dataset.turn ?? 0),
  };
}
