/** Checks the finished function from the article, one rule at a time. */
import assert from 'node:assert/strict';
import { freshSchema, openPool, sleep } from './lib.mjs';
import { idempotent } from './idempotent.mjs';

const schema = freshSchema('check');
const db = openPool(schema, 10);
await db.query(`CREATE SCHEMA ${schema}`);
await db.query(`CREATE TABLE api_keys_seen (
  account_id   bigint NOT NULL,
  key          text NOT NULL CHECK (length(key) <= 255),
  request_hash text NOT NULL,
  locked_until timestamptz NOT NULL,
  status       int,
  response     jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, key)
)`);

let charges = 0;
const work = async () => { charges++; await sleep(50); return { status: 201, body: { id: charges } }; };
const request = { account: 1, key: 'a', body: { amount: 1250 } };

const [first, second] = await Promise.all([idempotent(db, request, work), sleep(10).then(() => idempotent(db, request, work))]);
assert.deepEqual([first.status, second.status, charges], [201, 409, 1]);
assert.deepEqual(await idempotent(db, request, work), first);
assert.equal((await idempotent(db, { ...request, body: { amount: 9999 } }, work)).status, 422);
assert.equal((await idempotent(db, { ...request, account: 2 }, work)).status, 201);
assert.equal(charges, 2);

const failing = { account: 1, key: 'b', body: {} };
await assert.rejects(idempotent(db, failing, async () => { throw new Error('timeout'); }));
await sleep(5);
let passedOn;
assert.equal((await idempotent(db, failing, async (key) => { passedOn = key; return { status: 201, body: {} }; })).status, 201);
assert.match(passedOn, /^[0-9a-f]{64}$/);

const empty = { account: 1, key: 'd', body: {} };
await idempotent(db, empty, async () => ({ status: 204, body: null }));
assert.equal((await idempotent(db, empty, work)).status, 204);

const crashed = { account: 1, key: 'c', body: {} };
const slow = idempotent(db, crashed, async () => { await sleep(100); return { status: 201, body: { from: 'old owner' } }; });
await sleep(20);
await db.query(`UPDATE api_keys_seen SET locked_until = now() - interval '1 second' WHERE key = 'c'`);
await idempotent(db, crashed, async () => ({ status: 201, body: { from: 'new owner' } }));
await slow;
assert.equal((await idempotent(db, crashed, work)).body.from, 'new owner');
console.log('all rules hold');
await db.end();
