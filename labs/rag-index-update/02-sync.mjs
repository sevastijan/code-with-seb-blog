/**
 * Keeps a table of passages in step with the documents. Embeds only text that
 * it has not seen, deletes what is gone, and compares the result with a table
 * that was built from nothing. Needs Postgres with pgvector in DATABASE_URL.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { FILES, VERSIONS } from './00-fetch.mjs';
import { sections, pack } from './cut.mjs';

const schema = `sync_${Date.now().toString(36)}`;
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, options: `-c search_path=${schema},public` });
const sha = (text) => createHash('sha256').update(text).digest('hex');
let embedded = 0;

/** Stands for the call to an embedding model. The same text gives the same vector. */
async function embed(texts) {
  embedded += texts.length;
  return texts.map((text) => `[${[...createHash('sha256').update(text).digest().subarray(0, 8)].join(',')}]`);
}

/** Brings the passages of one document up to date in one transaction. */
export async function sync(table, documentId, text, model = 'model-1') {
  const passages = sections(text).flatMap(pack).map((content) => ({ content, hash: sha(`${model}\n${content}`) }));
  const client = await pool.connect();
  try {
    // Which texts have no vector yet, in any document?
    const wanted = [...new Map(passages.map((passage) => [passage.hash, passage])).values()];
    const known = await client.query('SELECT hash FROM vectors WHERE hash = ANY($1)', [wanted.map((passage) => passage.hash)]);
    const have = new Set(known.rows.map((row) => row.hash));
    const missing = wanted.filter((passage) => !have.has(passage.hash));
    const vectors = await embed(missing.map((passage) => passage.content));

    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [documentId]);
    await client.query(
      `INSERT INTO vectors (hash, embedding) SELECT * FROM unnest($1::text[], $2::vector[]) ON CONFLICT DO NOTHING`,
      [missing.map((passage) => passage.hash), vectors],
    );
    await client.query(
      `INSERT INTO ${table} (document_id, position, hash, content)
       SELECT $1, * FROM unnest($2::int[], $3::text[], $4::text[])
       ON CONFLICT (document_id, position) DO UPDATE SET hash = excluded.hash, content = excluded.content
       WHERE ${table}.hash <> excluded.hash`,
      [documentId, passages.map((_, i) => i), passages.map((passage) => passage.hash), passages.map((passage) => passage.content)],
    );
    await client.query(`DELETE FROM ${table} WHERE document_id = $1 AND position >= $2`, [documentId, passages.length]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

await pool.query(`CREATE SCHEMA ${schema}`);
await pool.query('CREATE EXTENSION IF NOT EXISTS vector SCHEMA public');
await pool.query('CREATE TABLE vectors (hash text PRIMARY KEY, embedding vector(8) NOT NULL)');
for (const table of ['passages', 'rebuilt']) {
  await pool.query(`CREATE TABLE ${table} (document_id text, position int, hash text NOT NULL REFERENCES vectors, content text NOT NULL, PRIMARY KEY (document_id, position))`);
}

const read = (version, file) => (existsSync(`data/${version}/${file}.md`) ? readFileSync(`data/${version}/${file}.md`, 'utf8') : '');
for (const version of VERSIONS) {
  embedded = 0;
  const started = performance.now();
  for (const file of FILES) await sync('passages', file, read(version, file));
  const { rows: [{ count }] } = await pool.query('SELECT count(*)::int FROM passages');
  console.log(`${version}: ${count} passages, ${embedded} embedded, ${Math.round(performance.now() - started)} ms without the model`);
}
for (const file of FILES) await sync('rebuilt', file, read(VERSIONS.at(-1), file));
const { rows: [{ count: different }] } = await pool.query(
  '(SELECT count(*)::int FROM (TABLE passages EXCEPT TABLE rebuilt UNION ALL (TABLE rebuilt EXCEPT TABLE passages)) d)');
console.log('rows that differ from a full rebuild:', different);
const { rows: [{ count: unused }] } = await pool.query('SELECT count(*)::int FROM vectors v WHERE NOT EXISTS (SELECT 1 FROM passages p WHERE p.hash = v.hash)');
console.log('vectors that no passage uses any more:', unused);
await pool.end();
