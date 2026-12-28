import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

for (const mode of ['legacy', 'auto'] as const) {
  test(`the real process answers a ${mode} client`, async () => {
    const client = new Client({ name: 'test', version: '1.0.0' }, { versionNegotiation: { mode } });
    const command = { command: 'node', args: ['src/stdio.ts'], env: { ...process.env, SHOP_CUSTOMER: 'anna' } as Record<string, string> };
    await client.connect(new StdioClientTransport({ ...command, stderr: 'ignore' }), { timeout: 5000 });
    assert.equal(client.getProtocolEra(), mode === 'auto' ? 'modern' : 'legacy');
    const result = await client.callTool({ name: 'get_order', arguments: { id: 'ORD-1001' } }, { timeout: 3000 });
    assert.equal((result.structuredContent as { id: string }).id, 'ORD-1001');
    await client.close();
  });
}
