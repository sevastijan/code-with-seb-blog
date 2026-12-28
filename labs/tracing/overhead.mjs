/** Experiment 4: what one span costs in the application, compared with a model call of about a second. */
import { BatchSpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace';

/** Accepts every batch and throws it away, so that only the SDK is measured. */
const sink = { export: (_spans, done) => done({ code: 0 }), shutdown: async () => {}, forceFlush: async () => {} };
const N = 100_000;
const attributes = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`app.key.${i}`, `value ${i}`]));

/** @returns {number} microseconds per span, median of five rounds */
function measure(tracer) {
  const rounds = [];
  for (let r = 0; r < 6; r++) {
    const start = performance.now();
    for (let i = 0; i < N; i++) tracer.startSpan('chat', { attributes }).end();
    rounds.push((performance.now() - start) * 1000 / N);
  }
  return rounds.slice(1).sort((a, b) => a - b)[2];
}

const provider = new TracerProvider({ spanProcessors: [new BatchSpanProcessor({ exporter: sink })] });
console.log(`microseconds per span with 12 attributes: ${measure(provider.getTracer('lab')).toFixed(1)}`);
