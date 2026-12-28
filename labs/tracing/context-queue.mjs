/** Experiment 1: the trace breaks in two when a run crosses a queue. */
import { ROOT_CONTEXT, context, propagation } from '@opentelemetry/api';
import { drain, sleep, tracer } from './setup.mjs';

/** Stands in for Redis or SQS: only the JSON payload survives the trip. */
const queue = [];

/** @param {boolean} withContext write the trace context into the message */
async function request(withContext) {
  await tracer.startActiveSpan('POST /tickets', async (span) => {
    const headers = {};
    if (withContext) propagation.inject(context.active(), headers);
    queue.push(JSON.stringify({ ticket: 42, headers }));
    span.end();
  });
}

/** The worker runs in its own loop, outside of the request's context. */
async function worker() {
  const message = JSON.parse(queue.shift());
  const parent = propagation.extract(ROOT_CONTEXT, message.headers);
  await context.with(parent, () => tracer.startActiveSpan('invoke_agent support', async (span) => {
    await sleep(5);
    tracer.startSpan('chat example-model').end();
    span.end();
  }));
}

for (const withContext of [false, true]) {
  await request(withContext);
  await worker();
  console.log(withContext ? 'traceparent in the message:' : 'payload only:');
  console.table(drain(), ['name', 'trace', 'parent']);
}
