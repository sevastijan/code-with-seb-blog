#!/usr/bin/env node
/**
 * Keeps architecture decision records honest and puts them in front of people.
 *
 * node adr.mjs check <dir>                 validates numbers, statuses and links
 * node adr.mjs for <dir> <changed files>   lists accepted records that cover the files
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, matchesGlob } from 'node:path';

const STATUSES = ['Proposed', 'Accepted', 'Rejected', 'Deprecated', 'Superseded'];

/** Reads every record in a directory, sorted by file name. */
export function load(dir) {
  return readdirSync(dir)
    .filter((file) => /^\d{4}-.+\.md$/.test(file))
    .sort()
    .map((file) => {
      const text = readFileSync(join(dir, file), 'utf8');
      const status = text.match(/^## Status\s+([\s\S]*?)(?=^## )/m)?.[1].trim() ?? '';
      const link = (verb) => status.match(new RegExp(`${verb}[^(]*\\(([^)]+)\\)`))?.[1] ?? null;
      return {
        file,
        number: Number(file.slice(0, 4)),
        title: text.match(/^# (.+)$/m)?.[1] ?? '',
        status: status.split(/\s/)[0],
        supersedes: link('Supersedes'),
        supersededBy: link('Superseded by'),
        reviewWhen: text.match(/^Review-when: (.+)$/m)?.[1] ?? null,
        appliesTo: (text.match(/^Applies-to: (.+)$/m)?.[1] ?? '').split(',').map((glob) => glob.trim()).filter(Boolean),
      };
    });
}

/** Returns one message for every broken rule. */
export function check(records) {
  const byFile = new Map(records.map((record) => [record.file, record]));
  const problems = [];
  records.forEach((record, index) => {
    const report = (message) => problems.push(`${record.file}: ${message}`);
    if (record.number !== index + 1) report(`expected number ${index + 1}`);
    if (!record.title.startsWith(`${record.number}. `)) report('number in the title does not match the file name');
    if (!STATUSES.includes(record.status)) report(`unknown status "${record.status}"`);
    if (record.appliesTo.length === 0) report('missing Applies-to');
    if (record.status === 'Superseded' && !record.supersededBy) report('superseded, but does not say by what');
    if (record.supersededBy && byFile.get(record.supersededBy)?.supersedes !== record.file) {
      report(`${record.supersededBy} does not link back`);
    }
    if (record.supersedes && byFile.get(record.supersedes)?.status !== 'Superseded') {
      report(`${record.supersedes} is still marked ${byFile.get(record.supersedes)?.status ?? 'missing'}`);
    }
  });
  return problems;
}

/** Accepted records whose Applies-to matches at least one changed file. */
export const covering = (records, files) =>
  records.filter(({ status, appliesTo }) =>
    status === 'Accepted' && files.some((file) => appliesTo.some((glob) => matchesGlob(file, glob))));

const [command, dir, ...files] = process.argv.slice(2);
if (command === 'check') {
  const problems = check(load(dir));
  problems.forEach((problem) => console.error(problem));
  process.exit(problems.length ? 1 : 0);
} else if (command === 'for') {
  for (const { file, title, reviewWhen } of covering(load(dir), files)) {
    console.log(`- [${title}](${dir}/${file})${reviewWhen ? `, review when ${reviewWhen}` : ''}`);
  }
}
