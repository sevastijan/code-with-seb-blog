import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { checkProject } from './check.mjs';

const TODAY = '2026-12-28';
const good = {
  id: 'chat', purpose: 'Answers questions', owner: 'support', role: 'provider', files: ['src/chat.js'], provider: 'X', model: 'm-1',
  personalData: [], talksToPeople: true, notice: 'label in the window', generates: ['text'], marking: 'done by the model provider, checked 2026-12-01',
  annexIII: false, reviewed: '2026-12-01',
};

/** Builds a small project and checks it. */
function check(change = {}, extraFiles = {}) {
  const root = mkdtempSync(join(tmpdir(), 'inventory-'));
  mkdirSync(join(root, 'src'));
  writeFileSync(join(root, 'ai-inventory.json'), JSON.stringify([{ ...good, ...change }]));
  for (const [name, text] of Object.entries({ 'src/chat.js': "import OpenAI from 'openai';\nconst model = 'm-1';", ...extraFiles })) writeFileSync(join(root, name), text);
  return checkProject(root, TODAY);
}

test('a complete entry passes', () => assert.deepEqual(check(), []));
test('a file without a model call is ignored', () => assert.deepEqual(check({}, { 'src/util.js': 'export const a = 1;' }), []));
test('a new model call without an entry fails', () => assert.match(check({}, { 'src/new.js': "import OpenAI from 'openai';" })[0], /in no entry/));
test('a raw call to a model API is found too', () => assert.match(check({}, { 'src/raw.js': "fetch('https://api.openai.com/v1/responses')" })[0], /in no entry/));
test('a changed model fails', () => assert.match(check({ model: 'm-2' })[0], /not in the code/));
test('an old review fails', () => assert.match(check({ reviewed: '2026-01-01' })[0], /361 days ago/));
test('an unreadable review date fails', () => assert.equal(check({ reviewed: 'soon' }).length, 1));
test('a missing owner fails', () => assert.match(check({ owner: undefined })[0], /no "owner"/));
test('a chat without a notice fails', () => assert.match(check({ notice: undefined })[0], /no notice/));
test('generated content without a decision fails', () => assert.match(check({ marking: undefined })[0], /marking/));
test('Annex III without an assessment fails', () => assert.match(check({ annexIII: true })[0], /339 days/));
test('Annex III with an assessment passes', () => assert.deepEqual(check({ annexIII: true, assessment: 'docs/ranking.md' }), []));
