/** One order in the example shop. */
export interface Order {
  id: string;
  customer: string;
  status: 'open' | 'shipped' | 'refunded';
  total: number;
  createdAt: string;
  internalNote: string;
}

const STATUSES = ['open', 'shipped', 'refunded'] as const;

/** 600 orders of three customers, the same on every start. */
export const orders: Order[] = Array.from({ length: 600 }, (_, index) => ({
  id: `ORD-${1001 + index}`,
  customer: ['anna', 'ben', 'cora'][index % 3]!,
  status: STATUSES[index % 7 === 0 ? 2 : index % 2]!,
  total: 20 + ((index * 37) % 480),
  createdAt: new Date(Date.UTC(2026, 0, 1 + (index % 360))).toISOString(),
  internalNote: `margin ${10 + (index % 30)}%, supplier batch ${index % 12}`,
}));
