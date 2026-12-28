/** Lets the SDK client find the login service on its own and prints every request it makes. */
import { Client, ClientCredentialsProvider, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createHttpServer } from '../src/auth.ts';
import { ISSUER, keys, oauthMetadata, RESOURCE, token } from './login.ts';

const orders = createHttpServer({ resource: RESOURCE, oauthMetadata, keys });

/** The fake network: the MCP server and a small login service. */
async function network(input: string | URL, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init);
  const url = new URL(request.url);
  let note = '';
  let response: Response;
  if (url.origin !== ISSUER) {
    note = request.headers.get('mcp-method') ?? '';
    response = await orders(request);
  } else if (url.pathname === '/token') {
    const form = new URLSearchParams(await request.text());
    note = `grant_type=${form.get('grant_type')} resource=${form.get('resource')} scope=${form.get('scope')}`;
    response = Response.json({
      access_token: await token({ aud: form.get('resource'), scope: form.get('scope') ?? '' }),
      token_type: 'Bearer',
      expires_in: 300,
    });
  } else {
    response = url.pathname === '/.well-known/oauth-authorization-server' ? Response.json(oauthMetadata) : new Response(null, { status: 404 });
  }
  console.log(`${response.status} ${request.method.padEnd(4)} ${url.host}${url.pathname}  ${note}`);
  return response;
}

const client = new Client({ name: 'job', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
await client.connect(
  new StreamableHTTPClientTransport(RESOURCE, {
    fetch: network,
    authProvider: new ClientCredentialsProvider({ clientId: 'job', clientSecret: 'secret', expectedIssuer: ISSUER }),
  }),
);
const result = await client.callTool({ name: 'get_order', arguments: { id: 'ORD-1001' } });
console.log(JSON.stringify(result.structuredContent));
await client.close();
