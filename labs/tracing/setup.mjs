/** Shared OpenTelemetry setup for the experiments: spans go to memory instead of a backend. */
import { context, propagation } from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { W3CTraceContextPropagator } from '@opentelemetry/core';
import { InMemorySpanExporter, SimpleSpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace';

context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
propagation.setGlobalPropagator(new W3CTraceContextPropagator());

export const exporter = new InMemorySpanExporter();
export const provider = new TracerProvider({ spanProcessors: [new SimpleSpanProcessor({ exporter })] });
export const tracer = provider.getTracer('lab');

/** @returns finished spans in a short form, and clears the exporter */
export function drain() {
  const spans = exporter.getFinishedSpans().map((s) => ({
    name: s.name,
    trace: s.spanContext().traceId.slice(0, 6),
    parent: s.parentSpanContext?.spanId ? 'yes' : 'none',
    ms: Math.round(s.duration[0] * 1000 + s.duration[1] / 1e6),
    'output tokens': s.attributes['gen_ai.usage.output_tokens'] ?? '-',
    status: ['UNSET', 'OK', 'ERROR'][s.status.code],
  }));
  exporter.reset();
  return spans;
}

/** @param {number} ms */
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
