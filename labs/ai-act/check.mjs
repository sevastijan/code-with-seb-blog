/**
 * Compares an inventory of AI features with the code that calls models.
 *
 * It answers "is the list complete and fresh?". It doesn't decide what the law asks for: the answers
 * about roles and risk are written by people, and the script only checks that somebody gave them.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Packages and hosts that mean "this file talks to a model". Extend it for your stack. */
const MODEL_CALL = /from ['"](?:@anthropic-ai\/sdk|openai|ai|@ai-sdk\/[\w-]+|@google\/genai)['"]|api\.(?:openai|anthropic)\.com/;
const REQUIRED = ['id', 'purpose', 'owner', 'role', 'files', 'provider', 'model', 'personalData', 'talksToPeople', 'generates', 'annexIII', 'reviewed'];
const ROLES = ['provider', 'deployer', 'both'];
const MAX_AGE_DAYS = 180;
const DAY = 86_400_000;

/** Date from which the high-risk rules apply to the areas of Annex III (Article 113, as amended in 2026). */
export const ANNEX_III_DATE = '2027-12-02';

/** Lists the source files of a folder. */
function sourceFiles(folder) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(?:[jt]sx?|mjs)$/.test(entry.name) && !entry.parentPath.includes('node_modules'))
    .map((entry) => join(entry.parentPath, entry.name));
}

/** Checks one entry of the inventory and returns its problems. */
function checkEntry(entry, root, today) {
  const problems = REQUIRED.filter((field) => entry[field] === undefined).map((field) => `no "${field}"`);
  if (problems.length) return problems;
  if (!ROLES.includes(entry.role)) problems.push(`unknown role "${entry.role}"`);
  const missing = entry.files.filter((file) => !existsSync(join(root, file)));
  problems.push(...missing.map((file) => `file does not exist: ${file}`));
  const code = entry.files.filter((file) => !missing.includes(file)).map((file) => readFileSync(join(root, file), 'utf8')).join('\n');
  if (!missing.length && !code.includes(entry.model)) problems.push(`model "${entry.model}" is not in the code`);
  const age = Math.floor((Date.parse(today) - Date.parse(entry.reviewed)) / DAY);
  if (!(age <= MAX_AGE_DAYS)) problems.push(`last review ${age} days ago`);
  if (entry.talksToPeople && !entry.notice) problems.push('talks to people, but no notice and no reason why not');
  if (entry.generates.length && !entry.marking) problems.push('generates content, but no decision about marking');
  if (entry.annexIII && !entry.assessment) {
    const left = Math.ceil((Date.parse(ANNEX_III_DATE) - Date.parse(today)) / DAY);
    problems.push(`in an area of Annex III, but no written assessment (${left} days until the rules apply)`);
  }
  return problems;
}

/** Checks the whole project and returns a list of problems. */
export function checkProject(root, today = new Date().toISOString().slice(0, 10)) {
  const inventory = JSON.parse(readFileSync(join(root, 'ai-inventory.json'), 'utf8'));
  const listed = new Set(inventory.flatMap(({ files = [] }) => files));
  const unlisted = sourceFiles(root)
    .filter((file) => MODEL_CALL.test(readFileSync(file, 'utf8')))
    .map((file) => relative(root, file))
    .filter((file) => !listed.has(file))
    .map((file) => `${file}: calls a model, but is in no entry`);
  return [...unlisted, ...inventory.flatMap((entry) => checkEntry(entry, root, today).map((problem) => `${entry.id ?? 'entry without id'}: ${problem}`))];
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = checkProject(process.argv[2] ?? '.', process.argv[3]);
  problems.forEach((problem) => console.log(`- ${problem}`));
  console.log(problems.length ? `${problems.length} problems` : 'Inventory is complete.');
  process.exitCode = problems.length ? 1 : 0;
}
