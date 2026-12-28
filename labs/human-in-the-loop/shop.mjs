/** A refund tool that keeps its own receipts, like a payment provider with idempotency keys. */
export function createRefund(pool, { crashAfterPaying = false } = {}) {
  let crash = crashAfterPaying;
  const receiptOf = (amount) => `Refunded ${amount}.`;
  return {
    read: async ({ order }) => (await pool.query('SELECT id, total, status FROM orders WHERE id = $1', [order])).rows[0],
    find: async (key) => {
      const { rows: [payment] } = await pool.query('SELECT amount FROM payments WHERE key = $1', [key]);
      return payment && receiptOf(payment.amount);
    },
    run: async ({ order }, key = null) => {
      const { rows: [payment] } = await pool.query(
        `WITH paid AS (INSERT INTO payments (key, order_id, amount) SELECT $2, id, total FROM orders WHERE id = $1
           ON CONFLICT (key) DO NOTHING RETURNING order_id, amount),
         closed AS (UPDATE orders SET status = 'refunded' WHERE id IN (SELECT order_id FROM paid))
         SELECT amount FROM paid`, [order, key]);
      if (crash) {
        crash = false;
        throw new Error('process killed');
      }
      return payment ? receiptOf(payment.amount) : 'Already refunded.';
    },
  };
}
