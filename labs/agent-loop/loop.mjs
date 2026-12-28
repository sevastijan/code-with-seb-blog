/**
 * An agent loop without a framework.
 *
 * `guard` is asked before each model call. It returns a reason to stop, or nothing.
 * `watch` sees each round of tool calls with results. It returns { stop } or { hint }, or nothing.
 */
import { callModel } from './model.mjs';

/** Runs one tool. Every outcome becomes text for the model, so one broken call can't end the run. */
async function runTool(tools, { id, name, input }) {
  const result = (content, is_error = false) => ({ type: 'tool_result', tool_use_id: id, content, ...(is_error && { is_error }) });
  if (!Object.hasOwn(tools, name)) return result(`Unknown tool "${name}". Available: ${Object.keys(tools).join(', ')}`, true);
  try {
    return result(JSON.stringify((await tools[name].run(input)) ?? null));
  } catch (error) {
    return result(`Error: ${error.message}`, true);
  }
}

/** Runs the agent until it answers, or until something stops it. */
export async function runAgent({ system, prompt, tools, model = callModel, guard = () => {}, watch = () => {}, onLimit = 'answer' }) {
  const messages = [{ role: 'user', content: prompt }];
  const usage = { calls: 0, input: 0, output: 0, lastInput: 0 };
  const steps = [];
  const definitions = Object.entries(tools).map(([name, { description, input_schema }]) => ({ name, description, input_schema }));

  /** Calls the model and counts what it used. */
  const ask = async (extra = {}) => {
    const reply = await model({ system, messages, tools: definitions, ...extra });
    usage.calls += 1;
    usage.input += reply.usage.input_tokens;
    usage.output += reply.usage.output_tokens;
    usage.lastInput = reply.usage.input_tokens;
    return reply;
  };
  const textOf = (reply) => reply.content.filter(({ type }) => type === 'text').map(({ text }) => text).join('\n');
  const end = (status, text) => ({ status, text, usage, steps, messages });

  /** Ends a run early: with one last answer without tools, or with nothing. */
  const stop = async (reason) => {
    if (onLimit !== 'answer') return end(reason, '');
    const note = { type: 'text', text: `Stop using tools now (${reason}). Say what you found, what is missing, and do not guess.` };
    const last = messages.at(-1);
    messages[messages.length - 1] = { ...last, content: [...(Array.isArray(last.content) ? last.content : [{ type: 'text', text: last.content }]), note] };
    return end(reason, textOf(await ask({ tool_choice: { type: 'none' } })));
  };

  while (true) {
    const reason = guard(usage, messages);
    if (reason) return stop(reason);
    const reply = await ask();
    if (reply.stop_reason === 'max_tokens') return end('cut_off', textOf(reply));
    if (reply.stop_reason !== 'tool_use') return end(reply.stop_reason === 'end_turn' ? 'done' : reply.stop_reason, textOf(reply));

    const calls = reply.content.filter(({ type }) => type === 'tool_use');
    const results = await Promise.all(calls.map((call) => runTool(tools, call)));
    messages.push({ role: 'assistant', content: reply.content }, { role: 'user', content: results });
    const round = calls.map(({ name, input }, i) => ({ name, input, result: results[i].content, error: Boolean(results[i].is_error) }));
    steps.push(...round);
    const verdict = watch(steps, round);
    if (verdict?.stop) return stop(verdict.stop);
    if (verdict?.hint) results.push({ type: 'text', text: verdict.hint });
  }
}
