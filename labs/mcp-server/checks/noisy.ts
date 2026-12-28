import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';

/** A stdio server that prints a log line to the stream given as argument. */
const log = process.argv[2] === 'stdout' ? console.log : console.error;

serveStdio(() => {
  const server = new McpServer({ name: 'noisy', version: '1.0.0' });
  server.registerTool('ping', { description: 'Answers pong' }, async () => {
    process.argv[3] === 'inline' ? process.stdout.write('working...') : log('ping was called');
    return { content: [{ type: 'text', text: 'pong' }] };
  });
  return server;
});
log('server started');
