import * as THREE from 'three';

/** 1 is "<", -1 is ">". */
export type Side = 1 | -1;

type Corner = [x: number, y: number];

/** World units for one unit of the 15 by 26 grid on which the mark is drawn. */
const UNIT = 0.1739;
const HALF_WIDTH = UNIT * 7.5;
const HALF_STROKE = UNIT * 2.5;

/** Height that one arm climbs. */
export const STEP = UNIT * 7;
/** Distance of each half from the middle of the closed mark. */
export const ARM = STEP / 2;
export const HALF_HEIGHT = STEP * 2 + HALF_STROKE * 2;
export const FULL_HEIGHT = STEP * 3 + HALF_STROKE * 2;

const DEPTH = 0.9;
const BEVEL = 0.045;
/** Horizontal thickness of an arm. */
const INNER = (HALF_STROKE * 2 * HALF_WIDTH) / STEP;

/** Corners of one half, centred on zero. */
export function halfCorners(side: Side): Corner[] {
  const open: Corner[] = [
    [HALF_WIDTH, STEP + HALF_STROKE],
    [-HALF_WIDTH, HALF_STROKE],
    [-HALF_WIDTH, -HALF_STROKE],
    [HALF_WIDTH, -STEP - HALF_STROKE],
    [HALF_WIDTH, -STEP + HALF_STROKE],
    [-HALF_WIDTH + INNER, 0],
    [HALF_WIDTH, STEP - HALF_STROKE],
  ];
  return open.map(([x, y]) => [x * side, y]);
}

/** Corners of the closed mark as one outline, so that the locked S has no seam. */
export function wholeCorners(): Corner[] {
  const [top, upper, lower, bottom] = [1.5, 0.5, -0.5, -1.5].map((step) => step * STEP);
  return [
    [HALF_WIDTH, top + HALF_STROKE],
    [-HALF_WIDTH, upper + HALF_STROKE],
    [-HALF_WIDTH, upper - HALF_STROKE],
    [HALF_WIDTH - INNER, lower],
    [-HALF_WIDTH, bottom + HALF_STROKE],
    [-HALF_WIDTH, bottom - HALF_STROKE],
    [HALF_WIDTH, lower - HALF_STROKE],
    [HALF_WIDTH, lower + HALF_STROKE],
    [-HALF_WIDTH + INNER, upper],
    [HALF_WIDTH, top - HALF_STROKE],
  ];
}

/** Turns corners into a solid with a fine bevel, centred on zero. */
export function extrude(corners: Corner[]): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape(corners.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: DEPTH,
    bevelEnabled: true,
    bevelSize: BEVEL,
    bevelOffset: -BEVEL,
    bevelThickness: BEVEL,
    bevelSegments: 5,
  });
  geometry.translate(0, 0, -DEPTH / 2);
  return geometry;
}
