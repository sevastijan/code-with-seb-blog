import assert from 'node:assert/strict';
import { clearOldToolResults } from './clear.ts';

const result = (id) => ({ role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: `rows ${id}` }] });
const history = [{ role: 'user', content: 'hi' }, result('a'), result('b'), { role: 'user', content: [...result('c').content, ...result('d').content] }];

assert.equal(clearOldToolResults(history, 10, 100), history);
const cleared = clearOldToolResults(history, 200, 100, 2);
assert.equal(cleared.length, 4);
assert.match(cleared[1].content[0].content, /removed/);
assert.match(cleared[2].content[0].content, /removed/);
assert.equal(cleared[2].content[0].tool_use_id, 'b');
assert.deepEqual(cleared[3].content.map((block) => block.content), ['rows c', 'rows d']);
console.log('ok');
