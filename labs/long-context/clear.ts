type Block = { type: string; content?: unknown; [key: string]: unknown };
type Message = { role: 'user' | 'assistant'; content: string | Block[] };

const REMOVED = '[result removed, call the tool again if you need it]';

/** Empties old tool results, but only when the history is over the limit. Keeps the newest ones. */
export function clearOldToolResults(messages: Message[], tokens: number, limit: number, keep = 3): Message[] {
  if (tokens < limit) return messages;
  let seen = 0;
  return messages.toReversed().map((message) => {
    if (typeof message.content === 'string') return message;
    const content = message.content.toReversed().map((block) => {
      if (block.type !== 'tool_result') return block;
      seen += 1;
      return seen <= keep ? block : { ...block, content: REMOVED };
    });
    return { ...message, content: content.toReversed() };
  }).toReversed();
}
