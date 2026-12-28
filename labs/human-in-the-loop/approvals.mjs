/** Approvals that survive a restart. Every function takes a pg pool. */
import { isDeepStrictEqual } from 'node:util';

/** Runs `work` in one transaction. */
async function transaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/** Saves the run and one question for a person. `shown` holds the facts that the person will see. */
export async function pause(pool, { messages, results = [], call, shown, hours = 24 }) {
  return transaction(pool, async (client) => {
    const { rows: [run] } = await client.query('INSERT INTO runs (messages, results) VALUES ($1, $2) RETURNING id', [JSON.stringify(messages), JSON.stringify(results)]);
    const { rows: [approval] } = await client.query(
      `INSERT INTO approvals (run_id, call_id, tool, input, shown, expires_at)
       VALUES ($1, $2, $3, $4, $5, now() + make_interval(hours => $6)) RETURNING id`,
      [run.id, call.id, call.name, call.input, shown, hours],
    );
    return { runId: run.id, approvalId: approval.id };
  });
}

/** Records a decision. Only the first one counts, and only before the deadline. */
export async function decide(pool, id, person, yes) {
  const { rowCount } = await pool.query(
    `UPDATE approvals SET status = $3, decided_by = $2
     WHERE id = $1 AND status = 'pending' AND expires_at > now()`,
    [id, person, yes ? 'approved' : 'rejected'],
  );
  return rowCount === 1;
}

/**
 * Carries out an approved action. Safe to call again after a crash.
 * `tools[name]` has read(input), which returns the facts of now, and run(input, key).
 */
export async function execute(pool, id, tools) {
  return transaction(pool, async (client) => {
    const { rows: [approval] } = await client.query(`SELECT * FROM approvals WHERE id = $1 AND status = 'approved' FOR UPDATE`, [id]);
    if (!approval) return null;
    const finish = async (status, result) => {
      await client.query('UPDATE approvals SET status = $2, result = $3 WHERE id = $1', [id, status, result]);
      return { status, result };
    };
    const tool = tools[approval.tool];
    if (!tool) return finish('stale', `Not done. The tool ${approval.tool} no longer exists.`);
    // After a crash the action may have changed the facts itself, so ask for its receipt first.
    const receipt = await tool.find(id);
    if (receipt) return finish('done', receipt);
    if (!isDeepStrictEqual(await tool.read(approval.input), approval.shown)) return finish('stale', 'Not done. The order changed after the approval.');
    return finish('done', await tool.run(approval.input, id));
  });
}

/** Turns the outcome into a tool result and returns the messages for the next model call. */
export async function resumeMessages(pool, runId) {
  const { rows: [run] } = await pool.query('SELECT messages, results FROM runs WHERE id = $1', [runId]);
  const { rows } = await pool.query('SELECT *, expires_at <= now() AS late FROM approvals WHERE run_id = $1', [runId]);
  const textOf = ({ status, late, result }) => {
    if (status === 'rejected') return 'A person said no. Do not try this again.';
    if (status === 'pending' && late) return 'Nobody answered in time. The action was not done.';
    return result;
  };
  const answers = rows.map((row) => ({ type: 'tool_result', tool_use_id: row.call_id, content: textOf(row) }));
  if (answers.some(({ content }) => content === null)) return null;
  return [...run.messages, { role: 'user', content: [...run.results, ...answers] }];
}
