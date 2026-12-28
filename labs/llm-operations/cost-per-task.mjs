/**
 * Cost of one solved task: failed attempts, the check and the person who takes over.
 * All prices and rates are assumptions, change them at the top.
 */
const HANDOVER = 4; // USD, a person solves the case
const MISSED = 15; // USD, a wrong result that nobody noticed is repaired later

/** cost: USD per attempt; solved: share solved in one attempt; missed: share that is wrong and looks fine */
const options = {
  small: { cost: 0.03, solved: 0.62, missed: 0.06 },
  large: { cost: 0.24, solved: 0.8, missed: 0.03 },
};

/**
 * @param {{cost: number, solved: number, missed: number}} o
 * @returns three ways to state the price of the same work, in USD
 */
function price(o, handover = HANDOVER, missed = MISSED) {
  const handedOver = 1 - o.solved - o.missed;
  return {
    'per attempt': o.cost,
    'model cost per solved task': o.cost / o.solved,
    'everything, per task': o.cost + handedOver * handover + o.missed * missed,
  };
}

const round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +v.toFixed(3)]));
console.log(`Handover ${HANDOVER} USD, unnoticed mistake ${MISSED} USD`);
console.table(Object.fromEntries(Object.entries(options).map(([k, o]) => [k, round(price(o))])));

// Small model first, the large one only for cases the small one gives up on.
// Assumption: these cases are harder, so the large model solves fewer of them than usual.
const SOLVED_HARD = 0.5;
const { small, large } = options;
const givenUp = 1 - small.solved - small.missed;
const cascade = {
  cost: small.cost + givenUp * large.cost,
  solved: small.solved + givenUp * SOLVED_HARD,
  missed: small.missed + givenUp * large.missed,
};
console.log('Cascade:', round({ ...cascade }), round(price(cascade)));

console.log('Everything per task when the cost of a person changes:');
console.table([0, 0.5, 1, 2, 4, 8].map((h) => ({
  'handover USD': h,
  small: +price(small, h, h * MISSED / HANDOVER)['everything, per task'].toFixed(2),
  large: +price(large, h, h * MISSED / HANDOVER)['everything, per task'].toFixed(2),
  cascade: +price(cascade, h, h * MISSED / HANDOVER)['everything, per task'].toFixed(2),
})));
