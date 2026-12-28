import { McpServer, requireScopes } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { orders, type Order } from './orders.ts';

/** The fields a model may see. `internalNote` and `customer` stay inside. */
const orderView = z.object({
  id: z.string(),
  status: z.enum(['open', 'shipped', 'refunded']),
  total: z.number().describe('Total in EUR'),
  createdAt: z.string().describe('ISO 8601 date'),
});

/** Picks the public fields of an order. */
const view = ({ id, status, total, createdAt }: Order) => ({ id, status, total, createdAt });

/** A tool result that carries both data and text. */
const ok = <T extends Record<string, unknown>>(data: T) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(data) }],
  structuredContent: data,
});

/** A failure that the model can read and correct. */
const fail = (text: string) => ({ content: [{ type: 'text' as const, text }], isError: true });

/**
 * Builds a server that sees the orders of one customer.
 *
 * @param customer Taken from the login or the environment, never from the model.
 */
export function buildServer(customer: string): McpServer {
  const server = new McpServer({ name: 'orders', version: '1.0.0' });
  const mine = () => orders.filter((order) => order.customer === customer);

  server.registerTool(
    'search_orders',
    {
      title: 'Search orders',
      description:
        'Lists the orders of the current customer, newest first. Use it to find an order id. ' +
        'Returns at most 20 orders and a cursor for the next page.',
      inputSchema: z.strictObject({
        status: z.enum(['open', 'shipped', 'refunded']).optional(),
        limit: z.number().int().min(1).max(20).default(10),
        cursor: z.string().optional().describe('nextCursor from the previous page'),
      }),
      outputSchema: z.object({ orders: z.array(orderView), total: z.number(), nextCursor: z.string().optional() }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ status, limit, cursor }) => {
      const found = mine()
        .filter((order) => !status || order.status === status)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
      const start = cursor ? found.findIndex((order) => order.id === cursor) + 1 : 0;
      if (cursor && start === 0) return fail('Unknown cursor. Call search_orders again without a cursor.');
      const page = found.slice(start, start + limit);
      const more = start + limit < found.length;
      return ok({ orders: page.map(view), total: found.length, ...(more && { nextCursor: page.at(-1)!.id }) });
    },
  );

  server.registerTool(
    'get_order',
    {
      title: 'Get one order',
      description: 'Returns one order of the current customer by its id, for example ORD-1001.',
      inputSchema: z.strictObject({ id: z.string().regex(/^ORD-\d+$/) }),
      outputSchema: orderView,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ id }) => {
      const order = mine().find((entry) => entry.id === id);
      return order ? ok(view(order)) : fail(`No order ${id} for this customer. Use search_orders to find ids.`);
    },
  );

  server.registerTool(
    'refund_order',
    {
      title: 'Refund an order',
      description: 'Refunds a shipped order in full. This cannot be undone. Calling it twice has no further effect.',
      inputSchema: z.strictObject({ id: z.string().regex(/^ORD-\d+$/) }),
      outputSchema: orderView,
      // Checked over HTTP, where the caller has a token. On stdio there is no token to check.
      scopeChallenge: requireScopes('orders:write'),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ id }) => {
      const order = mine().find((entry) => entry.id === id);
      if (!order) return fail(`No order ${id} for this customer. Use search_orders to find ids.`);
      if (order.status === 'open') return fail(`${id} has not shipped yet. Only shipped orders can be refunded.`);
      order.status = 'refunded';
      return ok(view(order));
    },
  );

  return server;
}
