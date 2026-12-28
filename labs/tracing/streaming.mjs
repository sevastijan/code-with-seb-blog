/** Experiment 2: a span that ends when the stream starts, not when it finishes. */
import { SpanStatusCode } from '@opentelemetry/api';
import { drain, sleep, tracer } from './setup.mjs';

/** Fake model stream: 20 chunks, 10 ms apart, usage in the last one. Optionally fails half way. */
async function* modelStream(failAt = Infinity) {
  for (let i = 1; i <= 20; i++) {
    await sleep(10);
    if (i === failAt) throw new Error('connection reset');
    yield i === 20 ? { text: 'x', usage: { output: 180 } } : { text: 'x' };
  }
}

/** Wrong: `await` only waits for the stream object, so the span measures nothing. */
async function naive(failAt) {
  return tracer.startActiveSpan('naive', async (span) => {
    try { return modelStream(failAt); } finally { span.end(); }
  });
}

/** Right: the span lives inside the generator and ends with it, also when the reader leaves. */
async function* traced(failAt) {
  const span = tracer.startSpan('traced');
  const started = performance.now();
  let first = true;
  try {
    for await (const chunk of modelStream(failAt)) {
      if (first) span.setAttribute('gen_ai.response.time_to_first_chunk', (performance.now() - started) / 1000);
      first = false;
      if (chunk.usage) span.setAttribute('gen_ai.usage.output_tokens', chunk.usage.output);
      yield chunk;
    }
  } catch (error) {
    span.setAttribute('error.type', error.name);
    span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
    throw error;
  } finally {
    span.end();
  }
}

/** @param {AsyncIterable<unknown>} stream @param {number} [stopAfter] simulates a closed browser tab */
async function read(stream, stopAfter = Infinity) {
  let n = 0;
  try { for await (const _ of stream) if (++n >= stopAfter) break; } catch { /* the caller sees the error */ }
}

for (const [label, failAt, stopAfter] of [['complete', undefined, undefined], ['fails at chunk 10', 10, undefined], ['user leaves after 5', undefined, 5]]) {
  await read(await naive(failAt), stopAfter);
  await read(traced(failAt), stopAfter);
  console.log(label);
  console.table(drain(), ['name', 'ms', 'output tokens', 'status']);
}
