/** Saves replies of a real API in files, and plays them back in tests. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Removes what must not go into a public repository. */
export function scrub(text) {
  return text
    .replace(/(\\?"(?:user_id|organization|account_id)\\?"\s*:\s*\\?")[^"\\]+/g, '$1removed')
    .replace(/\b(sk|key|org|proj)[-_][A-Za-z0-9_-]{12,}/g, '$1-removed');
}

/**
 * A response with a recorded body. A network cuts a stream anywhere, even in
 * the middle of a letter, so `size` says how many bytes arrive together.
 */
export function replay({ status, type, body }, size = Infinity) {
  const bytes = new TextEncoder().encode(body);
  const stream = new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += size) controller.enqueue(bytes.slice(i, i + size));
      controller.close();
    },
  });
  return new Response(stream, { status, headers: { 'content-type': type } });
}

/**
 * Wraps fetch. In tests it only plays files. With LLM_RECORD=1 it calls the
 * real API for requests that have no file yet.
 * @param {string} dir Folder for the recordings.
 * @param {typeof fetch} realFetch
 */
export function recorded(dir, realFetch = fetch, record = process.env.LLM_RECORD === '1') {
  return async (url, options) => {
    // The key contains the whole request, so a changed prompt never gets an old answer.
    const key = createHash('sha256').update(`${url}\n${options.body}`).digest('hex').slice(0, 16);
    const file = join(dir, `${key}.json`);
    if (!existsSync(file)) {
      if (!record) throw new Error(`No recording for this request (${key}). The prompt has changed? Run again with LLM_RECORD=1.`);
      const response = await realFetch(url, options);
      const body = scrub(await response.text());
      if (response.status === 429 || response.status >= 500) throw new Error(`Not recorded, the API answered ${response.status}`);
      mkdirSync(dir, { recursive: true });
      const entry = { recordedAt: new Date().toISOString().slice(0, 10), request: JSON.parse(options.body), status: response.status, type: response.headers.get('content-type'), body };
      writeFileSync(file, `${JSON.stringify(entry, null, 1)}\n`);
    }
    return replay(JSON.parse(readFileSync(file, 'utf8')));
  };
}
