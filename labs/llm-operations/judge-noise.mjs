/** How much of a quality drop is visible when the judge makes mistakes. */
const drop = (sensitivity, specificity, before = 0.92, after = 0.85) => {
  // Share marked "pass": good answers it accepts plus bad answers it misses.
  const seen = (rate) => rate * sensitivity + (1 - rate) * (1 - specificity);
  return { 'accepts good %': sensitivity * 100, 'catches bad %': specificity * 100, before: +(100 * seen(before)).toFixed(1), after: +(100 * seen(after)).toFixed(1), 'visible drop': +(100 * (seen(before) - seen(after))).toFixed(1) };
};
console.table([drop(1, 1), drop(0.95, 0.9), drop(0.95, 0.7), drop(0.9, 0.5)]);
