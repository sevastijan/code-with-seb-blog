/**
 * Turns replies of an OpenAI-compatible API into the small object that the
 * assistant uses: { content, toolCalls, finish, usage }.
 */

/** An error with the status of the response, so that the caller can decide about a retry. */
function failure(status, message) {
  return Object.assign(new Error(message), { status });
}

const readUsage = (usage) => ({ input: usage?.prompt_tokens ?? 0, output: usage?.completion_tokens ?? 0 });

/** Parses the input of a tool call. Broken JSON becomes null, and the tool refuses it. */
function readCall(call) {
  let input = null;
  try {
    input = JSON.parse(call.function.arguments || '{}');
  } catch { /* The model wrote invalid JSON. */ }
  return { id: call.id, name: call.function.name, input };
}

/** Reads a complete reply. */
export async function readResponse(response) {
  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw failure(response.ok ? 502 : response.status, 'the reply is not JSON');
  }
  const choice = data.choices?.[0];
  if (!response.ok || data.error || !choice) throw failure(response.ok ? (Number(data.error?.code) || 502) : response.status, data.error?.message ?? 'no choice');
  return {
    content: choice.message.content ?? '',
    toolCalls: (choice.message.tool_calls ?? []).map(readCall),
    finish: choice.finish_reason,
    usage: readUsage(data.usage),
  };
}

/**
 * Reads a stream.
 * @param {Response} response
 * @param {(text: string) => void} onText Gets every new piece of visible text.
 */
export async function readStream(response, onText = () => {}) {
  if (!response.ok) return readResponse(response);
  const result = { content: '', calls: [], finish: null, usage: readUsage() };
  const decoder = new TextDecoder();
  let buffer = '';
  let done = false;

  const readLine = (line) => {
    if (!line.startsWith('data:')) return; // Comments and empty lines.
    const payload = line.slice(5).trim();
    if (payload === '[DONE]') { done = true; return; }
    const data = JSON.parse(payload);
    if (data.error) throw failure(Number(data.error.code) || 502, data.error.message);
    if (data.usage) result.usage = readUsage(data.usage);
    const choice = data.choices?.[0];
    if (!choice) return;
    result.finish = choice.finish_reason ?? result.finish;
    if (choice.delta?.content) {
      result.content += choice.delta.content;
      onText(choice.delta.content);
    }
    for (const part of choice.delta?.tool_calls ?? []) {
      const call = (result.calls[part.index] ??= { id: '', function: { name: '', arguments: '' } });
      call.id ||= part.id ?? '';
      call.function.name ||= part.function?.name ?? '';
      call.function.arguments += part.function?.arguments ?? '';
    }
  };

  for await (const bytes of response.body) {
    buffer += decoder.decode(bytes, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) readLine(line.trimEnd());
  }
  if (buffer) readLine(buffer);
  if (!done || !result.finish) throw failure(502, 'the stream ended too early');
  return { content: result.content, toolCalls: result.calls.map(readCall), finish: result.finish, usage: result.usage };
}
