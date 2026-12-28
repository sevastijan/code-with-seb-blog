/**
 * Four ways to give an agent an identity, and what one orders API can tell about each call.
 *
 * Tokens are real signed JWTs, checked with `jose`. The authorization server is a small stand-in for the
 * token exchange of RFC 8693, so the lab shows the rules and not a product you can run.
 */
import { generateKeyPair, jwtVerify, SignJWT } from 'jose';
import { pathToFileURL } from 'node:url';

const ISSUER = 'https://auth.example.com';
const ORDERS = 'https://orders.example.com';
const { publicKey, privateKey } = await generateKeyPair('ES256');

const orders = [
  { id: 1, customer: 'anna', total: 20 },
  { id: 3, customer: 'ben', total: 999 },
];

/** Clients that may exchange tokens, and the most each of them may ever ask for. */
export const agents = {
  'support-agent': { enabled: true, audience: [ORDERS], scope: ['orders:read'] },
  'billing-agent': { enabled: true, audience: [ORDERS], scope: ['orders:read', 'orders:refund'] },
};

/** Signs a token. */
export function issue({ sub, aud, scope, act, client_id, ttl = 300 }) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ scope: scope.join(' '), client_id, ...(act && { act }) })
    .setProtectedHeader({ alg: 'ES256' })
    .setIssuer(ISSUER)
    .setSubject(sub)
    .setAudience(aud)
    .setIssuedAt(now)
    .setExpirationTime(now + ttl)
    .sign(privateKey);
}

/** Swaps the token of a user for a narrower one that names the agent. The client is already authenticated. */
export async function exchange({ client, subjectToken, audience, scope }) {
  const agent = agents[client];
  if (!agent?.enabled) throw new Error('invalid_client');
  const { payload: user } = await jwtVerify(subjectToken, publicKey, { issuer: ISSUER, audience: client });
  const allowed = scope.every((name) => agent.scope.includes(name) && user.scope.split(' ').includes(name));
  if (!allowed) throw new Error('invalid_scope');
  if (!agent.audience.includes(audience)) throw new Error('invalid_target');
  return issue({ sub: user.sub, aud: audience, scope, act: { sub: client }, client_id: client, ttl: 60 });
}

/** The orders API. It trusts the token for who, and the request only for what. */
export async function ordersApi(token, { action, id }) {
  const { payload } = await jwtVerify(token, publicKey, { issuer: ISSUER, audience: ORDERS });
  if (!payload.scope.split(' ').includes(`orders:${action}`)) throw new Error('insufficient_scope');
  const order = orders.find((row) => row.id === id && row.customer === payload.sub);
  if (!order) throw new Error('not_found');
  return { order, log: `user=${payload.sub} agent=${payload.act?.sub ?? '-'} action=${action} order=${id}` };
}

/** An API behind one shared key, or a service account: it believes the customer named in the request. */
export async function trustingApi(key, { id, customer }) {
  if (key !== 'shared-key') throw new Error('unauthorized');
  const order = orders.find((row) => row.id === id && row.customer === customer);
  if (!order) throw new Error('not_found');
  return { order, log: `caller=shared-key order=${id}` };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = ['orders:read', 'orders:refund'];
  const userAtApi = await issue({ sub: 'anna', aud: ORDERS, scope: all, client_id: 'web-app' });
  const userAtAgent = await issue({ sub: 'anna', aud: 'support-agent', scope: all, client_id: 'web-app' });
  const request = { client: 'support-agent', subjectToken: userAtAgent, audience: ORDERS, scope: ['orders:read'] };
  const exchanged = await exchange(request);
  const show = async (label, call) =>
    console.log(label.padEnd(46), await call().then((r) => `OK  ${r.log ?? 'token issued'}`, (e) => `NO  ${e.code ?? e.message}`));

  await show('shared key, own order', () => trustingApi('shared-key', { id: 1, customer: 'anna' }));
  await show('shared key, model writes customer=ben', () => trustingApi('shared-key', { id: 3, customer: 'ben' }));
  await show('forwarded user token, own order', () => ordersApi(userAtApi, { action: 'read', id: 1 }));
  await show('forwarded user token, order of ben', () => ordersApi(userAtApi, { action: 'read', id: 3 }));
  await show('forwarded user token, refund', () => ordersApi(userAtApi, { action: 'refund', id: 1 }));
  await show('exchanged token, own order', () => ordersApi(exchanged, { action: 'read', id: 1 }));
  await show('exchanged token, order of ben', () => ordersApi(exchanged, { action: 'read', id: 3 }));
  await show('exchanged token, refund', () => ordersApi(exchanged, { action: 'refund', id: 1 }));
  await show('agent asks for the refund scope', () => exchange({ ...request, scope: all }));
  await show('agent asks for another API', () => exchange({ ...request, audience: 'https://hr.example.com' }));
  await show('token for the agent sent straight to the API', () => ordersApi(userAtAgent, { action: 'read', id: 1 }));
  agents['support-agent'].enabled = false;
  await show('support agent switched off, new exchange', () => exchange(request));
  await show('support agent switched off, old token', () => ordersApi(exchanged, { action: 'read', id: 1 }));
}
