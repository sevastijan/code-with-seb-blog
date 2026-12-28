import assert from 'node:assert/strict';
import test from 'node:test';
import { agents, exchange, issue, ordersApi, trustingApi } from './identity.mjs';

const ORDERS = 'https://orders.example.com';
const user = (scope = ['orders:read', 'orders:refund'], aud = 'support-agent') => issue({ sub: 'anna', aud, scope, client_id: 'web-app' });
const ask = async (extra = {}) => exchange({ client: 'support-agent', subjectToken: await user(), audience: ORDERS, scope: ['orders:read'], ...extra });

test('a shared key lets the model choose the customer', async () => {
  assert.equal((await trustingApi('shared-key', { id: 3, customer: 'ben' })).order.total, 999);
});
test('an exchanged token names the user and the agent', async () => {
  assert.equal((await ordersApi(await ask(), { action: 'read', id: 1 })).log, 'user=anna agent=support-agent action=read order=1');
});
test('the order of another customer is not found', async () => {
  await assert.rejects(ordersApi(await ask(), { action: 'read', id: 3 }), /not_found/);
});
test('the agent cannot get a scope it does not have', async () => {
  await assert.rejects(ask({ scope: ['orders:refund'] }), /invalid_scope/);
});
test('the agent cannot get a scope the user does not have', async () => {
  const subjectToken = await user(['orders:read'], 'billing-agent');
  await assert.rejects(ask({ client: 'billing-agent', subjectToken, scope: ['orders:refund'] }), /invalid_scope/);
});
test('a token meant for one agent is useless to another', async () => {
  await assert.rejects(ask({ client: 'billing-agent' }), { code: 'ERR_JWT_CLAIM_VALIDATION_FAILED' });
});
test('a token for the agent is refused by the API', async () => {
  await assert.rejects(ordersApi(await user(), { action: 'read', id: 1 }), { code: 'ERR_JWT_CLAIM_VALIDATION_FAILED' });
});
test('another API is refused at the exchange', async () => {
  await assert.rejects(ask({ audience: 'https://hr.example.com' }), /invalid_target/);
});
test('an expired token is refused', async () => {
  const token = await issue({ sub: 'anna', aud: ORDERS, scope: ['orders:read'], client_id: 'x', ttl: -1 });
  await assert.rejects(ordersApi(token, { action: 'read', id: 1 }), { code: 'ERR_JWT_EXPIRED' });
});
test('switching off one agent leaves the other working', async () => {
  agents['support-agent'].enabled = false;
  await assert.rejects(ask(), /invalid_client/);
  assert.ok(await ask({ client: 'billing-agent', subjectToken: await user(undefined, 'billing-agent') }));
  agents['support-agent'].enabled = true;
});
