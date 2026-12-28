import { ORDERS } from './tickets.mjs';

const text = { type: 'string' };

/** Tools over the invented data. Writes land in `actions`, so a run can be compared with the right answer. */
export function createShop(email) {
  const actions = [];
  const find = (id) => {
    const found = ORDERS.find((order) => order.id === id && order.email === email);
    if (!found) throw new Error(`No order ${id} for this customer`);
    return found;
  };
  const write = (action) => ({ id }) => {
    find(id);
    actions.push(`${action} ${id}`);
    return { ok: true };
  };
  const byId = { type: 'object', properties: { id: text }, required: ['id'] };
  return {
    actions,
    find,
    tools: {
      get_order: { description: 'Read one order of the customer by its number', input_schema: byId, run: ({ id }) => find(id) },
      list_orders: { description: 'List all orders of the customer. Use it when the order number is missing or wrong', input_schema: { type: 'object', properties: {} }, run: () => ORDERS.filter((order) => order.email === email) },
      refund: { description: 'Pay the full total of an order back', input_schema: byId, run: write('refund') },
      escalate: { description: 'Hand an order to a person who decides about the refund', input_schema: byId, run: write('escalate') },
    },
  };
}
