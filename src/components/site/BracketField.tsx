'use client';

import { useEffect, useRef } from 'react';
import { startBracketField } from './bracket-field';

/** A field of bracket pairs. Pairs near the pointer lock into the mark. */
export function BracketField() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => (canvas.current ? startBracketField(canvas.current) : undefined), []);
  return <canvas ref={canvas} aria-hidden="true" />;
}
