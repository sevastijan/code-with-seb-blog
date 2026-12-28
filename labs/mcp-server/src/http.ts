import { createServer } from 'node:http';
import { hostHeaderValidation, toNodeHandler } from '@modelcontextprotocol/node';
import type { OAuthMetadata } from '@modelcontextprotocol/server';
import { createRemoteJWKSet } from 'jose';
import { createHttpServer } from './auth.ts';

/** Reads a setting that has no safe default. */
function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name}`);
  return value;
}

const resource = new URL(setting('MCP_RESOURCE'));
const issuer = setting('MCP_ISSUER');
const answer = await fetch(`${issuer}/.well-known/oauth-authorization-server`);
if (!answer.ok) throw new Error(`No metadata at ${issuer}: HTTP ${answer.status}`);
const oauthMetadata = (await answer.json()) as OAuthMetadata;
if (oauthMetadata.issuer !== issuer || !oauthMetadata.jwks_uri) throw new Error('The login service metadata does not fit MCP_ISSUER');

const serve = toNodeHandler({ fetch: createHttpServer({ resource, oauthMetadata, keys: createRemoteJWKSet(new URL(String(oauthMetadata.jwks_uri))) }) });
const validHost = hostHeaderValidation([resource.hostname]);

createServer((req, res) => {
  if (validHost(req, res)) void serve(req, res);
}).listen(Number(process.env.PORT ?? 3000), '127.0.0.1', () => console.error(`orders server for ${resource}`));
