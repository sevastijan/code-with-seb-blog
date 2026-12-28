/**
 * Apply each change to the library and check three things: did the published
 * type file change, does the consumer still compile, and does it still work?
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { CASES } from './cases.mjs';

const ROOT = new URL('../.work/', import.meta.url).pathname;
const OPTIONS = { strict: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, types: [], skipLibCheck: true };

/** Compile one file. Returns the messages of the type checker. */
function compile(file, options) {
  const program = ts.createProgram([file], { ...OPTIONS, ...options });
  const messages = ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' '));
  program.emit();
  return messages;
}

/** Install one version of the library and run the consumer against it. */
function check(dir, source, consumer, exportsMap) {
  rmSync(dir, { recursive: true, force: true });
  const lib = join(dir, 'node_modules/lib');
  mkdirSync(join(lib, 'src'), { recursive: true });
  mkdirSync(join(dir, 'out'), { recursive: true });
  writeFileSync(join(dir, 'package.json'), '{ "type": "module" }');
  writeFileSync(join(lib, 'package.json'), JSON.stringify({ name: 'lib', type: 'module', main: './dist/index.js', types: './dist/index.d.ts', ...(exportsMap && { exports: './dist/index.js' }) }));
  writeFileSync(join(lib, 'src/index.ts'), source);
  const broken = compile(join(lib, 'src/index.ts'), { declaration: true, outDir: join(lib, 'dist'), rootDir: join(lib, 'src') });
  if (broken.length) throw new Error(`library does not compile: ${broken}`);
  writeFileSync(join(dir, 'app.ts'), `declare const console: { log(v: unknown): void };\n${consumer}`);
  const errors = compile(join(dir, 'app.ts'), { outDir: join(dir, 'out') });
  let output;
  try { output = execFileSync(process.execPath, [join(dir, 'out/app.js')], { encoding: 'utf8', stdio: 'pipe' }).replace(/\n$/, ''); } catch (e) { output = `crash: ${String(e.stderr).match(/^\w*Error.*$/m)?.[0]}`; }
  return { errors, output, types: readFileSync(join(lib, 'dist/index.d.ts'), 'utf8') };
}

const rows = CASES.map((c, i) => {
  const before = check(join(ROOT, `${i}-before`), c.before, c.consumer, false);
  if (before.errors.length || before.output !== c.expect) throw new Error(`${c.name}: consumer is broken from the start: ${before.errors} ${before.output}`);
  const after = check(join(ROOT, `${i}-after`), c.after, c.consumer, c.exportsMap);
  return { change: c.name, 'type file changed': before.types !== after.types ? 'yes' : 'no', compiler: after.errors.length ? 'ERROR' : 'ok', 'at runtime': after.output === c.expect ? 'ok' : `WRONG (${after.output})`.slice(0, 60) };
});
console.table(rows);
rmSync(ROOT, { recursive: true, force: true });
