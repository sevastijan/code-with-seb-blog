import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, UnsecuredJWT } from 'jose';
import type { OAuthMetadata } from '@modelcontextprotocol/server';

export const ISSUER = 'https://login.test';
export const RESOURCE = new URL('https://orders.test/mcp');

const pair = await generateKeyPair('ES256');
const stranger = await generateKeyPair('ES256');
/** Public keys of the fake login service. */
export const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'k1', alg: 'ES256' }] });

export const oauthMetadata: OAuthMetadata = {
  issuer: ISSUER,
  authorization_endpoint: `${ISSUER}/authorize`,
  token_endpoint: `${ISSUER}/token`,
  response_types_supported: ['code'],
  grant_types_supported: ['client_credentials'],
  token_endpoint_auth_methods_supported: ['client_secret_basic'],
};

/** Options for one token. The defaults make a good one. */
export interface TokenOptions {
  aud?: string | null;
  iss?: string;
  scope?: string;
  expires?: string | null;
  sub?: string;
  key?: 'own' | 'stranger' | 'none';
}

/** Issues a token, good or bad. */
export async function token(options: TokenOptions = {}): Promise<string> {
  const { aud = RESOURCE.href, iss = ISSUER, scope = 'orders:read', expires = '5m', sub = 'anna', key = 'own' } = options;
  const jwt = key === 'none' ? new UnsecuredJWT({ scope }) : new SignJWT({ scope }).setProtectedHeader({ alg: 'ES256', kid: 'k1' });
  jwt.setIssuer(iss).setSubject(sub).setIssuedAt();
  if (aud) jwt.setAudience(aud);
  if (expires) jwt.setExpirationTime(expires);
  if (jwt instanceof UnsecuredJWT) return jwt.encode();
  return jwt.sign(key === 'own' ? pair.privateKey : stranger.privateKey);
}

/** The bad tokens that a server has to refuse, with one good token on top. */
export const TOKENS: Record<string, TokenOptions> = {
  'good token': {},
  'expired yesterday': { expires: '-1d' },
  'signed by somebody else': { key: 'stranger' },
  'not signed at all': { key: 'none' },
  'from another issuer with the same keys': { iss: 'https://login.test/other-tenant' },
  'issued for another service': { aud: 'https://calendar.test/api' },
  'issued for no service': { aud: null },
  'without an expiry date': { expires: null },
  'without the orders:read scope': { scope: 'profile' },
};
