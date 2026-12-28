/** The first version of the client. It passes all tests with handwritten replies. */
export async function readResponse(response) {
  if (!response.ok) throw Object.assign(new Error('failed'), { status: response.status });
  const { choices: [{ message, finish_reason }], usage } = await response.json();
  return {
    content: message.content.trim(),
    toolCalls: (message.tool_calls ?? []).map((call) => ({ id: call.id, name: call.function.name, input: JSON.parse(call.function.arguments) })),
    finish: finish_reason,
    usage: { input: usage.prompt_tokens, output: usage.completion_tokens },
  };
}

export async function readStream(response, onText = () => {}) {
  if (!response.ok) throw Object.assign(new Error('failed'), { status: response.status });
  const result = { content: '', toolCalls: [], finish: null, usage: { input: 0, output: 0 } };
  const decoder = new TextDecoder();
  for await (const bytes of response.body) {
    for (const line of decoder.decode(bytes).split('\n\n').filter(Boolean)) {
      if (line === 'data: [DONE]') return result;
      const { choices: [{ delta, finish_reason }], usage } = JSON.parse(line.replace('data: ', ''));
      if (delta.content) {
        result.content += delta.content;
        onText(delta.content);
      }
      for (const call of delta.tool_calls ?? []) result.toolCalls.push({ id: call.id, name: call.function.name, input: JSON.parse(call.function.arguments) });
      if (finish_reason) result.finish = finish_reason;
      if (usage) result.usage = { input: usage.prompt_tokens, output: usage.completion_tokens };
    }
  }
  return result;
}
