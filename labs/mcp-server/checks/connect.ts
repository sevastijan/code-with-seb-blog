import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createMcpHandler, type AuthInfo, type McpServer } from '@modelcontextprotocol/server';

/** The parts of a tool result that the checks read. */
export interface ToolResult {
  isError?: boolean;
  content: { type: string; text?: string }[];
  structuredContent?: Record<string, unknown>;
}

/**
 * Connects a real client to a server in the same process. No port is opened.
 *
 * @param factory Builds the server, once per request.
 * @param authInfo The verified caller, as an auth gate would pass it on.
 */
export async function connect(factory: (caller?: AuthInfo) => McpServer, authInfo?: AuthInfo) {
  const handler = createMcpHandler((context) => factory(context.authInfo));
  const client = new Client({ name: 'check', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('http://test.local/mcp'), {
      fetch: (url, init) => handler.fetch(new Request(url, init), { authInfo }),
    }),
  );
  return {
    client,
    call: (name: string, args: Record<string, unknown> = {}) =>
      client.callTool({ name, arguments: args }) as Promise<ToolResult>,
    close: async () => {
      await client.close();
      await handler.close();
    },
  };
}
