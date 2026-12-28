import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keys, oauthMetadata, RESOURCE, token, TOKENS } from '../checks/login.ts';
import { call } from '../checks/request.ts';
import { createHttpServer } from '../src/auth.ts';

const serve = createHttpServer({ resource: RESOURCE, oauthMetadata, keys });

for (const [name, options] of Object.entries(TOKENS)) {
  const expected = name === 'good token' ? 200 : options.scope ? 403 : 401;
  test(`${name}: ${expected}`, async () => {
    assert.equal((await serve(call('search_orders', {}, await token(options)))).status, expected);
  });
}

test('no token: 401 with the address of the metadata', async () => {
  const response = await serve(call('search_orders', {}));
  assert.equal(response.status, 401);
  assert.match(response.headers.get('www-authenticate')!, /resource_metadata="https:\/\/orders\.test\//);
});

test('a refund needs the write scope', async () => {
  const refund = async (scope: string) => (await serve(call('refund_order', { id: 'ORD-1004' }, await token({ scope })))).status;
  assert.equal(await refund('orders:read'), 403);
  assert.equal(await refund('orders:read orders:write'), 200);
});

test('the customer comes from the token', async () => {
  const read = async (sub: string) => (await serve(call('get_order', { id: 'ORD-1002' }, await token({ sub })))).text();
  assert.match(await read('ben'), /structuredContent/);
  assert.match(await read('anna'), /No order ORD-1002/);
});
