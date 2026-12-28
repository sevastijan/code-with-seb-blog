import { createHash } from 'node:crypto';

const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

/** Fingerprint of what the model sees about a tool. */
export const pinOf = ({ name, description, params }) => hash([name, description, params]);

/** Fingerprint of one exact action. A person approves this, not a summary. */
export const actionId = (runId, tool, args) => hash([runId, tool, args]);

/**
 * Decides on every tool call, outside the model.
 *
 * A run is one task of one user. Sub-agents get the same run object, so they
 * share its budget, its taint mark and its stop switch.
 */
export function createGate({ tools, pins, scopesOf, approvals }) {
  return async function call(run, agent, name, args) {
    const deny = (reason) => {
      run.log.push({ agent: agent.name, name, args, denied: reason });
      return { denied: reason };
    };

    if (run.stopped) return deny('run stopped');
    if (run.callsLeft <= 0) return deny('budget spent');
    run.callsLeft -= 1;

    const tool = tools[name];
    if (!tool || pins[name] !== pinOf(tool)) return deny('unknown or changed tool');

    // Read again on every call: rights can disappear in the middle of a run.
    const allowed = scopesOf(run.user).has(tool.scope) && agent.scopes.includes(tool.scope);
    if (!allowed) return deny('missing scope');

    const problem = tool.check(args, run);
    if (problem) return deny(problem);

    const risky = tool.effect === 'irreversible' || (run.tainted && tool.effect !== 'read');
    if (risky && !approvals.delete(actionId(run.id, name, args))) return deny('needs approval');

    const result = await tool.execute(args, run);
    if (tool.untrusted) run.tainted = true;
    run.log.push({ agent: agent.name, name, args });
    return { result };
  };
}
