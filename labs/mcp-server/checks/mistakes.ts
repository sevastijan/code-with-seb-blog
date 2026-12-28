/** Makes five common mistakes on purpose and prints what the client or the model gets. */
import { createServer } from 'node:http';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { localhostHostValidation, toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { orders } from '../src/orders.ts';
import { buildServer } from '../src/server.ts';
import { connect } from './connect.ts';

const text = (value: string) => ({ content: [{ type: 'text' as const, text: value }] });
const print = (title: string, value: unknown) => console.log(`${title}\n    ${String(value).slice(0, 230)}\n`);

/** 1. A log line on stdout, the channel that carries the protocol. */
async function noisy(...args: string[]) {
  const client = new Client({ name: 'check', version: '1.0.0' });
  const problems: string[] = [];
  client.onerror = (error) => problems.push(error.message.split('\n')[0]!);
  try {
    await client.connect(new StdioClientTransport({ command: 'node', args: ['checks/noisy.ts', ...args], stderr: 'ignore' }));
    await client.callTool({ name: 'ping', arguments: {} }, { timeout: 2000 });
    return `answered, client errors: ${problems.length} ${problems[0] ?? ''}`;
  } catch (error) {
    return `failed: ${(error as Error).message}, client errors: ${problems.length} ${problems[0] ?? ''}`;
  } finally {
    await client.close();
  }
}
print('1a. log line on stderr', await noisy('stderr'));
print('1b. log line on stdout', await noisy('stdout'));
print('1c. text without a newline on stdout', await noisy('stderr', 'inline'));

/** 2. An error from a library reaches the model word for word. */
const leaky = await connect(() => {
  const server = new McpServer({ name: 'leaky', version: '1.0.0' });
  server.registerTool('report', { description: 'Loads a report' }, async () => {
    throw new Error('connect ECONNREFUSED postgres://admin:hunter2@10.0.3.7:5432/orders');
  });
  return server;
});
print('2. an error thrown in a tool', JSON.stringify(await leaky.call('report')));
await leaky.close();

/** 3. A misspelled argument with z.object and with z.strictObject. */
for (const [name, schema] of [
  ['z.object', z.object({ status: z.string().optional() })],
  ['z.strictObject', z.strictObject({ status: z.string().optional() })],
] as const) {
  const shop = await connect(() => {
    const server = new McpServer({ name: 'shop', version: '1.0.0' });
    server.registerTool('count_orders', { description: 'Counts orders', inputSchema: schema }, async ({ status }) =>
      text(`${orders.filter((order) => !status || order.status === status).length} orders`),
    );
    return server;
  });
  print(`3. {"state": "shipped"} with ${name}`, JSON.stringify(await shop.call('count_orders', { state: 'shipped' })));
  await shop.close();
}

/** 4. The current user in a module variable, with two requests at the same time. */
let current = '';
const shared = (name: string) =>
  connect(
    () => {
      const server = new McpServer({ name: 'shared', version: '1.0.0' });
      server.registerTool('whoami', { description: 'Names the caller' }, async (context) => {
        current = context.http!.authInfo!.clientId;
        await new Promise((resolve) => setTimeout(resolve, 20));
        return text(current);
      });
      return server;
    },
    { token: 't', clientId: name, scopes: [] },
  );
const [anna, ben] = await Promise.all([shared('anna'), shared('ben')]);
const names = await Promise.all([anna.call('whoami'), ben.call('whoami')]);
print('4. anna and ben ask "who am I" at the same time', names.map((result) => result.content[0]!.text).join(', '));
await Promise.all([anna.close(), ben.close()]);

/** 5. The size of a raw answer and of a designed one, in characters. */
const raw = orders.filter((order) => order.customer === 'anna');
const good = await connect(() => buildServer('anna'));
print('5a. every order with every field', `${JSON.stringify(raw).length} characters`);
print('5b. search_orders, default page', `${(await good.call('search_orders')).content[0]!.text!.length} characters`);
const listed = await good.client.listTools();
print('5c. the tool definitions themselves', `${JSON.stringify(listed.tools).length} characters for ${listed.tools.length} tools`);
await good.close();

/** 6. A request with a foreign Host header, with and without the check in front. */
const node = toNodeHandler(createMcpHandler(() => buildServer('anna')));
const validHost = localhostHostValidation();
for (const guarded of [false, true]) {
  const http = createServer((req, res) => {
    if (guarded && !validHost(req, res)) return;
    void node(req, res);
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => http.once('listening', resolve));
  const status = await new Promise((resolve) => {
    const body = JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'page', version: '1' } },
    });
    request(
      {
        port: (http.address() as AddressInfo).port,
        host: '127.0.0.1',
        method: 'POST',
        path: '/mcp',
        headers: { host: 'evil.example', 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      },
      (response) => {
        response.resume();
        resolve(response.statusCode);
      },
    ).end(body);
  });
  print(`6. Host: evil.example, ${guarded ? 'with' : 'without'} the host check`, `HTTP ${status}`);
  http.close();
}
