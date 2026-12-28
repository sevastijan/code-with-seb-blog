/** Calls a changed server the way a client with yesterday's tool list would. */
import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { connect } from './connect.ts';
import { call } from './request.ts';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { buildServer } from '../src/server.ts';

const done = async () => ({ content: [{ type: 'text' as const, text: 'done' }] });
const CHANGES: Record<string, (server: McpServer) => void> = {
  'nothing changed': (server) => server.registerTool('export', { inputSchema: z.strictObject({ month: z.string() }) }, done),
  'optional argument added': (server) =>
    server.registerTool('export', { inputSchema: z.strictObject({ month: z.string(), format: z.string().optional() }) }, done),
  'required argument added': (server) =>
    server.registerTool('export', { inputSchema: z.strictObject({ month: z.string(), format: z.string() }) }, done),
  'argument renamed': (server) => server.registerTool('export', { inputSchema: z.strictObject({ period: z.string() }) }, done),
  'tool renamed': (server) => server.registerTool('export_orders', { inputSchema: z.strictObject({ month: z.string() }) }, done),
};
for (const [name, register] of Object.entries(CHANGES)) {
  const shop = await connect(() => {
    const server = new McpServer({ name: 'shop', version: '2.0.0' });
    register(server);
    return server;
  });
  const answer = await shop.call('export', { month: '2026-12' }).then(
    (result) => `${result.isError ? 'tool error, the model reads:' : 'ok:'} ${result.content[0]!.text}`,
    (error) => `protocol error ${error.code}, the model reads nothing: ${error.message}`,
  );
  console.log(`${name.padEnd(26)}${answer}`);
  await shop.close();
}

const handler = createMcpHandler(() => buildServer('anna'));
const future = call('get_order', { id: 'ORD-1001' });
const body = (await future.text()).replaceAll('2026-07-28', '2027-06-30');
const headers = new Headers(future.headers);
headers.set('mcp-protocol-version', '2027-06-30');
const response = await handler.fetch(new Request(future.url, { method: 'POST', headers, body }));
console.log(`\nunknown protocol version  HTTP ${response.status} ${await response.text()}`);
const wrong = call('get_order', { id: 'ORD-1001' });
const lying = new Headers(wrong.headers);
lying.set('mcp-name', 'search_orders');
const mismatch = await handler.fetch(new Request(wrong.url, { method: 'POST', headers: lying, body: await wrong.text() }));
console.log(`header and body disagree  HTTP ${mismatch.status} ${await mismatch.text()}`);
