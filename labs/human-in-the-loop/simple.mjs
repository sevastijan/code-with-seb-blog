/** The version most people write first: save the question, read the status, act. For comparison only. */
export async function decide(pool, id, person, yes) {
  await pool.query('UPDATE approvals SET status = $2, decided_by = $3 WHERE id = $1', [id, yes ? 'approved' : 'rejected', person]);
  return true;
}

export async function execute(pool, id, tools) {
  const { rows: [approval] } = await pool.query('SELECT * FROM approvals WHERE id = $1', [id]);
  if (approval.status !== 'approved') return null;
  const result = await tools[approval.tool].run(approval.input);
  await pool.query(`UPDATE approvals SET status = 'done', result = $2 WHERE id = $1`, [id, result]);
  return { status: 'done', result };
}
