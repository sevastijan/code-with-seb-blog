/** Sends nine tokens to two servers: one that checks only the signature, and the one from src/auth.ts. */
import { createMcpHandler, OAuthError, OAuthErrorCode, requireBearerAuth } from '@modelcontextprotocol/server';
import { jwtVerify } from 'jose';
import { createHttpServer } from '../src/auth.ts';
import { buildServer } from '../src/server.ts';
import { call } from './request.ts';
import { keys, oauthMetadata, RESOURCE, token, TOKENS } from './login.ts';

/** Verifies the signature and nothing else, as a first version often does. */
const signatureOnly = requireBearerAuth({
  verifier: {
    async verifyAccessToken(value) {
      try {
        const { payload } = await jwtVerify(value, keys);
        return { token: value, clientId: payload.sub!, scopes: String(payload.scope).split(' '), expiresAt: payload.exp };
      } catch {
        throw new OAuthError(OAuthErrorCode.InvalidToken, 'Token rejected');
      }
    },
  },
});
const open = createMcpHandler(({ authInfo }) => buildServer(authInfo!.clientId));
const servers = {
  'signature only': async (request: Request) => {
    const auth = await signatureOnly(request);
    return auth instanceof Response ? auth : open.fetch(request, { authInfo: auth });
  },
  'src/auth.ts': createHttpServer({ resource: RESOURCE, oauthMetadata, keys }),
};

console.log(`${'token'.padEnd(42)}${Object.keys(servers).map((name) => name.padEnd(18)).join('')}`);
for (const [name, options] of Object.entries(TOKENS)) {
  const bearer = await token(options);
  const codes = [];
  for (const serve of Object.values(servers)) codes.push((await serve(call('search_orders', {}, bearer))).status);
  console.log(`${name.padEnd(42)}${codes.map((code) => String(code).padEnd(18)).join('')}`);
}

const serve = servers['src/auth.ts'];
const show = async (title: string, response: Response) =>
  console.log(`\n${title}\nHTTP ${response.status}\n${response.headers.get('www-authenticate') ?? ''}\n${(await response.text()).slice(0, 400)}`);
await show('no token', await serve(call('search_orders', {})));
await show('protected resource metadata', await serve(new Request('https://orders.test/.well-known/oauth-protected-resource/mcp')));
await show('refund with a read token', await serve(call('refund_order', { id: 'ORD-1002' }, await token())));
await show("anna reads ben's order", await serve(call('get_order', { id: 'ORD-1002' }, await token())));
