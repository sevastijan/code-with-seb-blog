/**
 * Cuts two versions of the same documents into passages and counts how many
 * passages of the new version did not exist before. Only those need an embedding.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { FILES, VERSIONS } from './00-fetch.mjs';
import { blocks, pack, sections, SIZE } from './cut.mjs';

const hash = (text) => createHash('sha256').update(text).digest('hex');
/** The headings above a section, such as "HTTP > Class: http.Agent > agent.destroy()". */
function withPath(text, passagesOf) {
  const path = [];
  return sections(text).flatMap((section) => {
    const heading = section[0].match(/^(#{1,6}) ([^\n]*)/);
    if (heading) path.splice(heading[1].length - 1, Infinity, heading[2]);
    return passagesOf(section).map((passage) => `${path.filter(Boolean).join(' > ')}\n\n${passage}`);
  });
}

const ways = {
  'every 1,000 characters, 200 overlap': (text) => Array.from({ length: Math.ceil(text.length / 800) }, (_, i) => text.slice(i * 800, i * 800 + SIZE)),
  'paragraphs, filled up from the start': (text) => pack(blocks(text)),
  'filled up inside each section': (text) => sections(text).flatMap(pack),
  // A paragraph starts a new passage when its own hash says so, not because of its position.
  'paragraphs, cut where the hash says so': (text) => {
    const groups = [[]];
    for (const block of blocks(text)) {
      if (Number.parseInt(hash(block).slice(0, 8), 16) % 3 === 0) groups.push([]);
      groups.at(-1).push(block);
    }
    return groups.filter((group) => group.length > 0).flatMap(pack);
  },
  'sections with the headings above them': (text) => withPath(text, pack),
  'sections, with the version in the text': (text, version) => sections(text).flatMap(pack).map((passage) => `Node.js ${version}\n\n${passage}`),
};

const read = (version, file) => (existsSync(`data/${version}/${file}.md`) ? readFileSync(`data/${version}/${file}.md`, 'utf8') : '');
const percent = (part, all) => `${((part / all) * 100).toFixed(1)}%`;

for (let i = 1; i < VERSIONS.length; i++) {
  const [before, after] = [VERSIONS[i - 1], VERSIONS[i]];
  const touched = FILES.filter((file) => read(before, file) !== read(after, file));
  let lines = 0;
  let newLines = 0;
  for (const file of FILES) {
    const old = new Set(read(before, file).split('\n'));
    const now = read(after, file).split('\n').filter((line) => line.trim());
    lines += now.length;
    newLines += now.filter((line) => !old.has(line)).length;
  }
  console.log(`\n${before} to ${after}: ${touched.length} of ${FILES.length} files changed, ${percent(newLines, lines)} of the lines are new`);
  const rows = {};
  for (const [name, cut] of Object.entries(ways)) {
    const old = new Set(FILES.flatMap((file) => cut(read(before, file), before)).map(hash));
    const now = FILES.flatMap((file) => cut(read(after, file), after));
    const fresh = now.filter((passage) => !old.has(hash(passage)));
    const inTouched = touched.flatMap((file) => cut(read(after, file), after)).length;
    rows[name] = {
      passages: now.length,
      'average length': Math.round(now.reduce((sum, passage) => sum + passage.length, 0) / now.length),
      'embed changed files': percent(inTouched, now.length),
      'embed changed passages': percent(fresh.length, now.length),
    };
  }
  console.table(rows);
}
