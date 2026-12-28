/**
 * Deletes a user in three ways and looks for what is left.
 *
 * Needs a throwaway Postgres where PGUSER is a superuser and PGDATA is readable on this machine.
 * The script creates and drops its own databases.
 */
import { execFileSync } from 'node:child_process';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';

const CANARY = 'CANARY-anna-knee-surgery';
const work = mkdtempSync(join(tmpdir(), 'erase-'));
const bin = process.env.PGBIN ? `${process.env.PGBIN}/` : '';
const tool = (name, ...args) => execFileSync(bin + name, args, { stdio: ['ignore', 'pipe', 'pipe'] });

/** Runs work on one connection and always closes it. */
async function withDb(database, fn) {
  const client = new pg.Client({ database });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

const recreate = (name) =>
  withDb('postgres', async (db) => {
    await db.query(`DROP DATABASE IF EXISTS ${name}`);
    await db.query(`CREATE DATABASE ${name}`);
  });

/** AES-256-GCM. The IV and the tag travel with the text. */
function seal(key, text) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]);
}

/** Opens what `seal` made. */
function open(key, box) {
  const decipher = createDecipheriv('aes-256-gcm', key, box.subarray(0, 12));
  decipher.setAuthTag(box.subarray(12, 28));
  return Buffer.concat([decipher.update(box.subarray(28)), decipher.final()]).toString('utf8');
}

const SCHEMA = `
  CREATE TABLE users (id int PRIMARY KEY, email text);
  CREATE TABLE messages (id serial, user_id int REFERENCES users ON DELETE CASCADE, body text);
  CREATE TABLE memories (id serial, user_id int, body text);
  CREATE TABLE chunks (id serial, source text, body text, embedding real[]);
  CREATE TABLE answer_cache (key text, body text);
  CREATE TABLE tool_log (id serial, payload jsonb);
`;
const TABLES = ['messages', 'memories', 'chunks', 'answer_cache', 'tool_log'];

/** One talk with an assistant, and every place where a normal app keeps a copy. */
async function seed(db, trace) {
  await db.query(SCHEMA);
  await db.query("INSERT INTO users VALUES (7, 'anna@example.com'), (8, 'ben@example.com')");
  await db.query('INSERT INTO messages (user_id, body) VALUES (8, $1), (7, $2)', ['Hello from Ben', `I am home, ${CANARY}`]);
  await db.query('INSERT INTO memories (user_id, body) VALUES (7, $1)', [`Summary: ${CANARY}`]);
  await db.query("INSERT INTO chunks (source, body, embedding) VALUES ('conversation-7', $1, '{0.1,0.2}')", [CANARY]);
  await db.query("INSERT INTO answer_cache VALUES ('hash-of-the-prompt', $1)", [`Get well soon. ${CANARY}`]);
  await db.query('INSERT INTO tool_log (payload) VALUES ($1)', [{ tool: 'extend_pickup', reason: CANARY }]);
  appendFileSync(trace, `${JSON.stringify({ user: 7, prompt: CANARY })}\n`);
}

/** Tables that still return the text, by search over the whole row. */
async function findInTables(db) {
  const hits = [];
  for (const table of TABLES) {
    const { rows } = await db.query(`SELECT count(*)::int AS n FROM ${table} t WHERE t::text LIKE $1`, [`%${CANARY}%`]);
    if (rows[0].n) hits.push(table);
  }
  return hits;
}

/** Looks for the text in the raw file of one table. */
async function inFile(db, table) {
  await db.query('CHECKPOINT');
  const { rows } = await db.query('SELECT pg_relation_filepath($1) AS path', [table]);
  return readFileSync(join(process.env.PGDATA, rows[0].path)).includes(CANARY);
}

/** Looks for the text in the write-ahead log. */
const inWal = () => {
  const dir = join(process.env.PGDATA, 'pg_wal');
  return readdirSync(dir).filter((name) => /^[0-9A-F]{24}$/.test(name)).some((name) => readFileSync(join(dir, name)).includes(CANARY));
};

console.log('1. DELETE FROM users');
const trace = join(work, 'trace.jsonl');
await recreate('erase_a');
await withDb('erase_a', (db) => seed(db, trace));
tool('pg_dump', '-Fc', '-f', join(work, 'backup.dump'), 'erase_a');
await withDb('erase_a', async (db) => {
  console.log('   before:', (await findInTables(db)).join(', '));
  await db.query('DELETE FROM users WHERE id = 7');
  console.log('   still in tables:', (await findInTables(db)).join(', '));
  console.log('   still in the trace file:', readFileSync(trace, 'utf8').includes(CANARY));

  console.log('2. Delete in every place on the list');
  await db.query('DELETE FROM memories WHERE user_id = 7');
  await db.query("DELETE FROM chunks WHERE source = 'conversation-7'");
  await db.query('DELETE FROM answer_cache WHERE body LIKE $1', [`%${CANARY}%`]);
  await db.query('DELETE FROM tool_log WHERE payload::text LIKE $1', [`%${CANARY}%`]);
  writeFileSync(trace, readFileSync(trace, 'utf8').split('\n').filter((line) => line && JSON.parse(line).user !== 7).join('\n'));
  console.log('   still in tables:', (await findInTables(db)).join(', ') || 'none');
  console.log('   in the raw file of messages:', await inFile(db, 'messages'));
  await db.query('VACUUM messages');
  console.log('   after VACUUM:', await inFile(db, 'messages'));
  await db.query('VACUUM FULL messages');
  console.log('   after VACUUM FULL:', await inFile(db, 'messages'));
  console.log('   in the write-ahead log:', inWal());
});
await recreate('erase_restored');
tool('pg_restore', '-d', 'erase_restored', join(work, 'backup.dump'));
console.log('   after restoring the backup:', (await withDb('erase_restored', findInTables)).join(', '));

/** Encrypts the messages with a key per user. `keyDb` says where the keys live. */
async function shredding(label, keyDb) {
  await recreate('erase_c');
  await recreate('erase_keys');
  const key = randomBytes(32);
  await withDb(keyDb, (db) => db.query('CREATE TABLE user_keys (user_id int PRIMARY KEY, key bytea)'));
  await withDb(keyDb, (db) => db.query('INSERT INTO user_keys VALUES (7, $1)', [key]));
  await withDb('erase_c', async (db) => {
    await db.query('CREATE TABLE messages (id serial, user_id int, body bytea)');
    await db.query('INSERT INTO messages (user_id, body) VALUES (7, $1)', [seal(key, `I am home, ${CANARY}`)]);
  });
  const dump = join(work, 'c.dump');
  tool('pg_dump', '-Fc', '-f', dump, 'erase_c');
  await withDb(keyDb, (db) => db.query('DELETE FROM user_keys WHERE user_id = 7'));
  await recreate('erase_restored');
  tool('pg_restore', '-d', 'erase_restored', dump);
  const message = await withDb('erase_restored', (db) => db.query('SELECT body FROM messages WHERE user_id = 7'));
  const findKey = async (database) =>
    withDb(database, (db) => db.query('SELECT key FROM user_keys WHERE user_id = 7')).then(({ rows }) => rows[0]?.key, () => undefined);
  const found = (await findKey('erase_restored')) ?? (await findKey(keyDb));
  console.log(`   ${label}: rows in the backup ${message.rows.length}, text ${found ? `readable: ${open(found, message.rows[0].body)}` : 'not readable, no key'}`);
}
console.log('3. One key per user, delete the key');
await shredding('keys in the same database', 'erase_c');
await shredding('keys in a separate database', 'erase_keys');

for (const name of ['erase_a', 'erase_restored', 'erase_c', 'erase_keys']) await withDb('postgres', (db) => db.query(`DROP DATABASE IF EXISTS ${name}`));
if (existsSync(work)) rmSync(work, { recursive: true });
