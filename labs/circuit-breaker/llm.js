export class FirstEventTimeout extends Error { name = 'FirstEventTimeout'; }

/** Resolves when the model starts to answer, and fails if it takes too long. */
export async function startStream(client, request, limitMs = 10_000) {
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(new FirstEventTimeout()), limitMs);
  try {
    const stream = await client.messages.create({ ...request, stream: true }, { signal: control.signal });
    const events = stream[Symbol.asyncIterator]();
    const first = await events.next();
    return (async function* () {
      if (!first.done) yield first.value;
      yield* { [Symbol.asyncIterator]: () => events };
    })();
  } catch (error) {
    throw control.signal.aborted ? control.signal.reason : error;
  } finally {
    clearTimeout(timer);
  }
}

/** Does this error say something about the health of the provider? */
export const isFailure = error => error.status === undefined || error.status >= 500;
