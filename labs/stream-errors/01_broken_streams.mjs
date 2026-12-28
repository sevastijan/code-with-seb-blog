/**
 * What does the application see when a stream breaks after the status 200 was sent?
 * Four common ways to read a stream meet six endings. No model and no API key are needed.
 * Usage: node 01_broken_streams.mjs
 */
import Anthropic from '@anthropic-ai/sdk';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { streamText } from 'ai';
import OpenAI from 'openai';

import { startServer } from './server.mjs';

const ENDINGS = { full: 'complete answer', limit: 'output limit reached', error: 'error event', end: 'closed without a final event', cut: 'connection reset', silence: 'silence' };
const PATIENCE = 3000;
const messages = [{ role: 'user', content: 'Can I return the bag?' }];

/** The loop from many tutorials: add up the text and ignore everything else. */
async function plainFetch(base, note) {
  const response = await fetch(`${base}/chat/completions`, { method: 'POST', body: '{}' });
  if (!response.ok) throw new Error(`status ${response.status}`);
  let buffer = '';
  for await (const part of response.body.pipeThrough(new TextDecoderStream())) {
    buffer += part;
    const lines = buffer.split('\n\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data: ') || line.includes('[DONE]')) continue;
      note.text += JSON.parse(line.slice(6)).choices?.[0]?.delta?.content ?? '';
    }
  }
}

/** The official OpenAI SDK with the usual loop. */
async function openaiSdk(base, note) {
  const client = new OpenAI({ baseURL: base, apiKey: 'none', maxRetries: 0 });
  for await (const chunk of await client.chat.completions.create({ model: 'fake', messages, stream: true })) {
    note.text += chunk.choices[0]?.delta?.content ?? '';
    note.reason = chunk.choices[0]?.finish_reason ?? note.reason;
  }
}

/** The official Claude SDK with its stream helper. */
async function claudeSdk(base, note) {
  const client = new Anthropic({ baseURL: base, apiKey: 'none', maxRetries: 0 });
  const stream = client.messages.stream({ model: 'fake', max_tokens: 100, messages });
  stream.on('text', (text) => { note.text += text; });
  note.reason = (await stream.finalMessage()).stop_reason;
}

/** Vercel AI SDK, reading only the text. */
async function aiSdk(base, note) {
  const provider = createOpenAICompatible({ name: 'fake', baseURL: base });
  const result = streamText({ model: provider.chatModel('fake'), messages, maxRetries: 0, onError: ({ error }) => { note.logged = String(error?.message ?? error); } });
  for await (const text of result.textStream) note.text += text;
  note.reason = await Promise.resolve(result.finishReason).catch((error) => `rejected: ${error.message}`);
}

/** Runs one reader against one ending and describes what the application noticed. */
async function observe(reader, base) {
  const note = { text: '' };
  const patience = new Promise((resolve) => setTimeout(resolve, PATIENCE, 'still waiting'));
  const work = reader(base, note).then(() => 'finished', (error) => `throws ${error.constructor.name}: ${error.message}`);
  const outcome = await Promise.race([work, patience]);
  return { outcome, reason: note.reason ?? '-', logged: note.logged ?? '-', words: note.text.split(' ').length };
}

const server = await startServer();
for (const [name, reader] of Object.entries({ 'plain fetch': plainFetch, 'OpenAI SDK': openaiSdk, 'Claude SDK': claudeSdk, 'AI SDK textStream': aiSdk })) {
  console.log(`\n${name}`);
  for (const [ending, label] of Object.entries(ENDINGS)) {
    const { outcome, reason, logged, words } = await observe(reader, `${server.url}/${ending}`);
    console.log(`  ${label.padEnd(30)} ${String(words).padStart(2)} words   reason: ${reason.padEnd(12)} logged: ${logged.slice(0, 40).padEnd(26)} ${outcome}`);
  }
}
server.stop();
process.exit(0);
