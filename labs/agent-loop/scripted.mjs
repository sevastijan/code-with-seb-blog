/** A model that follows a script, for tests that must be exact and free. Tokens are counted as characters / 4. */
import { roughTokens } from './limits.mjs';

export const say = (text) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }] });
export const use = (...calls) => ({ stop_reason: 'tool_use', content: calls.map(([name, input], i) => ({ type: 'tool_use', id: `t${i}`, name, input })) });

/** `script` gets the number of the call, and returns a reply. */
export function scripted(script) {
  const requests = [];
  const model = async (body) => {
    requests.push(structuredClone(body));
    const reply = body.tool_choice?.type === 'none' ? say('Partial answer.') : script(requests.length);
    return { ...reply, usage: { input_tokens: roughTokens([body.system, body.tools, body.messages]), output_tokens: roughTokens(reply.content) } };
  };
  return { model, requests };
}
