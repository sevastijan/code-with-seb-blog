import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { connect } from '../checks/connect.ts';
import { buildServer } from '../src/server.ts';

const FILE = new URL('./tools.snapshot.json', import.meta.url);

test('the tool definitions are the reviewed ones', async () => {
  const { client, close } = await connect(() => buildServer('anna'));
  const { tools } = await client.listTools();
  await close();
  const now = `${JSON.stringify(tools, null, 2)}\n`;
  if (process.env.UPDATE_SNAPSHOT || !existsSync(FILE)) writeFileSync(FILE, now);
  assert.equal(now, readFileSync(FILE, 'utf8'));
});
