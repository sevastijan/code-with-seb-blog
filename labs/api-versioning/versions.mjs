/**
 * Date based versions. The application always produces the newest shape, and
 * each entry knows how to turn it into the shape from before that date.
 */
export const versions = [
  {
    date: '2026-03-01',
    note: 'total became an object with a currency',
    downgradeResponse: ({ total, ...order }) => ({ ...order, total: total.amount }),
    upgradeRequest: (body) => ('total' in body ? { ...body, total: { amount: body.total, currency: 'EUR' } } : body),
  },
  {
    date: '2026-09-01',
    note: 'the status "refunded" was added',
    downgradeResponse: (order) => (order.status === 'refunded' ? { ...order, status: 'paid' } : order),
    upgradeRequest: (body) => body,
  },
];

export const FIRST = '2026-01-01';
export const LATEST = versions.at(-1).date;

/** Turns the newest response into what a client of `version` expects. Newest change first. */
export const toClient = (version, response) =>
  versions.filter((v) => v.date > version).reduceRight((body, v) => v.downgradeResponse(body), response);

/** Turns a request from a client of `version` into the newest shape. Oldest change first. */
export const fromClient = (version, request) =>
  versions.filter((v) => v.date > version).reduce((body, v) => v.upgradeRequest(body), request);
