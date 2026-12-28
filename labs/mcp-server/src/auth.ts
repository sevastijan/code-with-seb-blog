import {
  createMcpHandler,
  OAuthError,
  OAuthErrorCode,
  oauthMetadataResponse,
  requireBearerAuth,
  type AuthInfo,
  type OAuthMetadata,
} from '@modelcontextprotocol/server';
import { jwtVerify, type JWTVerifyGetKey } from 'jose';
import { buildServer } from './server.ts';

/** What the server has to know about the login service. */
export interface AuthSettings {
  /** The public address of this MCP server. Tokens have to be issued for it. */
  resource: URL;
  /** Metadata of the authorization server, as it publishes them. */
  oauthMetadata: OAuthMetadata;
  /** Public keys of the authorization server. */
  keys: JWTVerifyGetKey;
}

/**
 * Turns a JWT into the caller, or rejects it.
 *
 * Checks signature, algorithm, issuer and expiry. The audience is reported as
 * `resource`, and the gate compares it with the address of this server.
 */
export function createVerifier({ resource, oauthMetadata, keys }: AuthSettings) {
  return async function verifyAccessToken(token: string): Promise<AuthInfo> {
    try {
      const { payload } = await jwtVerify(token, keys, {
        issuer: oauthMetadata.issuer,
        algorithms: ['ES256'],
        requiredClaims: ['sub', 'exp', 'aud'],
      });
      const meant = [payload.aud ?? []].flat().includes(resource.href);
      return {
        token,
        clientId: payload.sub!,
        scopes: String(payload.scope ?? '').split(' ').filter(Boolean),
        expiresAt: payload.exp,
        resource: meant ? resource : undefined,
      };
    } catch {
      throw new OAuthError(OAuthErrorCode.InvalidToken, 'Token rejected');
    }
  };
}

/** The whole HTTP side: public metadata, the token gate, then the MCP server. */
export function createHttpServer(settings: AuthSettings) {
  const { resource, oauthMetadata } = settings;
  const metadataUrl = new URL(`/.well-known/oauth-protected-resource${resource.pathname}`, resource).href;
  const gate = requireBearerAuth({
    verifier: { verifyAccessToken: createVerifier(settings) },
    requiredScopes: ['orders:read'],
    expectedResource: resource,
    resourceMetadataUrl: metadataUrl,
  });
  const handler = createMcpHandler(({ authInfo }) => {
    if (!authInfo) throw new Error('The gate has to run first');
    return buildServer(authInfo.clientId);
  });

  return async function fetch(request: Request): Promise<Response> {
    const metadata = oauthMetadataResponse(request, {
      oauthMetadata,
      resourceServerUrl: resource,
      scopesSupported: ['orders:read'],
    });
    if (metadata) return metadata;
    if (new URL(request.url).pathname !== resource.pathname) return new Response('Not found', { status: 404 });
    const auth = await gate(request);
    return auth instanceof Response ? auth : handler.fetch(request, { authInfo: auth });
  };
}
