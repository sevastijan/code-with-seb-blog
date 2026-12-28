import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { connect } from '../checks/connect.ts';
import { buildServer } from '../src/server.ts';

let shop: Awaited<ReturnType<typeof connect>>;
beforeEach(async () => {
  shop = await connect(() => buildServer('anna'), { token: 't', clientId: 'anna', scopes: ['orders:read', 'orders:write'] });
});
afterEach(() => shop.close());

/** The orders in a search result. */
const found = async (args: Record<string, unknown>) =>
  (await shop.call('search_orders', args)).structuredContent as { orders: { id: string }[]; total: number; nextCursor?: string };

test('pages contain every order once', async () => {
  const ids: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await found({ limit: 20, ...(cursor && { cursor }) });
    ids.push(...page.orders.map((order) => order.id));
    cursor = page.nextCursor;
  } while (cursor);
  assert.equal(ids.length, 200);
  assert.equal(new Set(ids).size, 200);
});

test('an order of another customer looks like a missing one', async () => {
  const other = await shop.call('get_order', { id: 'ORD-1002' });
  const missing = await shop.call('get_order', { id: 'ORD-9999' });
  assert.equal(other.isError, true);
  assert.equal(other.content[0]!.text!.replace('ORD-1002', 'ORD-9999'), missing.content[0]!.text);
});

test('internal fields never leave the server', async () => {
  const answers = [await shop.call('search_orders', {}), await shop.call('get_order', { id: 'ORD-1001' })];
  assert.doesNotMatch(JSON.stringify(answers), /margin|supplier|"customer"/);
});

test('a wrong call says what to do next', async () => {
  const typo = await shop.call('search_orders', { state: 'shipped' });
  assert.equal(typo.isError, true);
  assert.match(typo.content[0]!.text!, /state/);
  const tooMany = await shop.call('search_orders', { limit: 500 });
  assert.equal(tooMany.isError, true);
  const missing = await shop.call('get_order', { id: 'ORD-9999' });
  assert.match(missing.content[0]!.text!, /search_orders/);
});

test('a refund works once and an open order is refused', async () => {
  const [shipped] = (await found({ status: 'shipped', limit: 1 })).orders;
  const first = await shop.call('refund_order', { id: shipped!.id });
  const second = await shop.call('refund_order', { id: shipped!.id });
  assert.equal(first.structuredContent!.status, 'refunded');
  assert.deepEqual(second.structuredContent, first.structuredContent);
  const [open] = (await found({ status: 'open', limit: 1 })).orders;
  assert.equal((await shop.call('refund_order', { id: open!.id })).isError, true);
});
