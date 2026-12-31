/**
 * A place that the chrome mark flies to.
 * @param props.half "s" holds the whole mark, "a" holds "<" and "b" holds ">".
 * @param props.turn Turn of the solid around its vertical axis, in radians.
 */
export function Place({ half, turn }: { half: 's' | 'a' | 'b'; turn: number }) {
  return <i data-half={half} data-turn={turn} />;
}
