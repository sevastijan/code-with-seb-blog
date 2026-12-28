import { createHash } from 'node:crypto';

const hashOf = (body) => createHash('sha256').update(JSON.stringify(body)).digest('hex');

/** Runs `work` once for each key and gives every repeated request the first answer. */
export async function idempotent(db, { account, key, body }, work) {
  const hash = hashOf(body);
  const claim = await db.query(
    `INSERT INTO api_keys_seen (account_id, key, request_hash, locked_until)
     VALUES ($1, $2, $3, now() + interval '60 seconds')
     ON CONFLICT (account_id, key) DO UPDATE SET locked_until = excluded.locked_until
       WHERE api_keys_seen.request_hash = excluded.request_hash
         AND api_keys_seen.status IS NULL
         AND api_keys_seen.locked_until < now()
     RETURNING locked_until::text AS lease`,
    [account, key, hash]);

  if (claim.rowCount === 0) {
    const { rows: [seen] } = await db.query(
      'SELECT request_hash, status, response FROM api_keys_seen WHERE account_id = $1 AND key = $2',
      [account, key]);
    if (seen.request_hash !== hash) return { status: 422, body: { error: 'key_used_for_another_request' } };
    if (seen.status === null) return { status: 409, body: { error: 'request_in_progress' } };
    return { status: seen.status, body: seen.response };
  }

  const { lease } = claim.rows[0];
  try {
    const result = await work(hashOf([account, key]));
    await db.query(
      'UPDATE api_keys_seen SET status = $4, response = $5 WHERE account_id = $1 AND key = $2 AND locked_until = $3::timestamptz',
      [account, key, lease, result.status, result.body]);
    return result;
  } catch (error) {
    // The outcome is unknown. Let the next attempt take over, with the same downstream key.
    await db.query(
      'UPDATE api_keys_seen SET locked_until = now() WHERE account_id = $1 AND key = $2 AND locked_until = $3::timestamptz',
      [account, key, lease]);
    throw error;
  }
}
