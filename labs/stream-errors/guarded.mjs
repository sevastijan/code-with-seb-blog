/** Raised when a stream stops before the model has finished. Carries the text so far. */
export class IncompleteAnswer extends Error {
  constructor(reason, text, cause) {
    super(`Incomplete answer: ${reason}`, { cause });
    this.name = 'IncompleteAnswer';
    this.reason = reason;
    this.text = text;
  }
}

/** Passes the events on and fails when the next one takes longer than idleMs. */
async function* withIdleLimit(events, idleMs) {
  const iterator = events[Symbol.asyncIterator]();
  for (;;) {
    let timer;
    const silence = new Promise((_, reject) => { timer = setTimeout(reject, idleMs, new Error(`no event for ${idleMs} ms`)); });
    const step = await Promise.race([iterator.next(), silence]).finally(() => clearTimeout(timer));
    if (step.done) return;
    yield step.value;
  }
}

/**
 * Reads an OpenAI-style stream to its real end.
 * @param {AsyncIterable<object>} events chunks of a chat completion
 * @param {{ onText: (text: string) => void, idleMs?: number }} options
 * @returns {Promise<string>} the complete text
 * @throws {IncompleteAnswer} for every ending except a normal stop
 */
export async function readToTheEnd(events, { onText, idleMs = 20_000 }) {
  let text = '';
  let reason = null;
  try {
    for await (const chunk of withIdleLimit(events, idleMs)) {
      const choice = chunk.choices[0];
      const part = choice?.delta?.content ?? '';
      text += part;
      if (part) onText(part);
      reason = choice?.finish_reason ?? reason;
    }
  } catch (error) {
    throw new IncompleteAnswer(error.message, text, error);
  }
  if (reason !== 'stop') throw new IncompleteAnswer(reason ?? 'no final event', text);
  return text;
}
