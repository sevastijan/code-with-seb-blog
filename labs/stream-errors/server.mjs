import { createServer } from 'node:http';

/** The sentence that every stream sends, one word per event. */
export const WORDS = 'You can return the bag within 30 days but only if the label is still on it'.split(' ');
/** The stream breaks after this word, which turns the rule into its opposite. */
const BREAK_AT = 9;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Events in the format of OpenAI chat completions. */
const openai = {
  start: () => [],
  word: (text) => `data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: 'fake', choices: [{ index: 0, delta: { role: 'assistant', content: text }, finish_reason: null }] })}\n\n`,
  end: (reason) => [`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: 'fake', choices: [{ index: 0, delta: {}, finish_reason: reason === 'full' ? 'stop' : 'length' }] })}\n\n`, 'data: [DONE]\n\n'],
  error: () => `data: ${JSON.stringify({ error: { message: 'Provider disconnected', code: 502 } })}\n\n`,
};

const event = (type, data) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;

/** Events in the format of the Claude Messages API. */
const claude = {
  start: () => [
    event('message_start', { message: { id: 'x', type: 'message', role: 'assistant', model: 'fake', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 9, output_tokens: 1 } } }),
    event('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }),
  ],
  word: (text) => event('content_block_delta', { index: 0, delta: { type: 'text_delta', text } }),
  end: (reason) => [
    event('content_block_stop', { index: 0 }),
    event('message_delta', { delta: { stop_reason: reason === 'full' ? 'end_turn' : 'max_tokens', stop_sequence: null }, usage: { output_tokens: 20 } }),
    event('message_stop', {}),
  ],
  error: () => event('error', { error: { type: 'overloaded_error', message: 'Overloaded' } }),
};

/**
 * Starts a server that answers with status 200 and then fails in the way named in the path,
 * for example /cut/chat/completions or /error/v1/messages.
 */
export const startServer = async () => {
  const server = createServer(async (request, response) => {
    request.resume();
    const scenario = request.url.split('/')[1];
    const format = request.url.includes('messages') ? claude : openai;
    response.writeHead(200, { 'content-type': 'text/event-stream' });
    for (const text of format.start()) response.write(text);
    const words = scenario === 'full' ? WORDS : WORDS.slice(0, BREAK_AT);
    for (const [index, word] of words.entries()) {
      response.write(format.word((index ? ' ' : '') + word));
      await pause(5);
    }
    if (scenario === 'cut') return response.destroy();
    if (scenario === 'silence') return undefined;
    if (scenario === 'error') response.write(format.error());
    if (scenario === 'full' || scenario === 'limit') for (const text of format.end(scenario)) response.write(text);
    return response.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, stop: () => { server.closeAllConnections(); server.close(); } };
};
