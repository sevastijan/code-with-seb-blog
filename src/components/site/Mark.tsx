const OPEN = 'M15 0L0 7L0 12L15 19L15 14L5.357 9.5L15 5Z';
const SHUT = 'M0 7L15 14L15 19L0 26L0 21L9.643 16.5L0 12Z';
const WHOLE = 'M15 0L0 7L0 12L9.643 16.5L0 21L0 26L15 19L15 14L5.357 9.5L15 5Z';

/** The mark: "<" and ">" locked into an S. */
export function Mark() {
  return (
    <svg viewBox="0 0 15 26" aria-hidden="true">
      <path d={WHOLE} />
    </svg>
  );
}

/** Both halves of the mark as separate shapes, so that a button can move them. */
export function MarkHalves() {
  return (
    <svg viewBox="0 0 15 26" aria-hidden="true">
      <path className="l" d={OPEN} />
      <path className="r" d={SHUT} />
    </svg>
  );
}

/** One half of the mark as an icon: "open" is "<", "shut" is ">". */
export function Bracket({ kind }: { kind: 'open' | 'shut' }) {
  return (
    <svg
      className="bracket"
      viewBox={kind === 'open' ? '0 0 15 19' : '0 7 15 19'}
      aria-hidden="true"
    >
      <path fill="currentColor" d={kind === 'open' ? OPEN : SHUT} />
    </svg>
  );
}
