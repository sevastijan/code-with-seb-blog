/** Experiment 5: does the SDK accept a structured value, as v0.1.0 of the GenAI conventions requires? */
import { JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { exporter, tracer } from './setup.mjs';

const messages = [{ role: 'user', parts: [{ type: 'text', content: 'Where is order 42?' }] }];
tracer.startSpan('structured', { attributes: { 'gen_ai.input.messages': messages } }).end();
tracer.startSpan('string', { attributes: { 'gen_ai.input.messages': JSON.stringify(messages) } }).end();
for (const span of exporter.getFinishedSpans()) {
  const payload = JSON.parse(new TextDecoder().decode(JsonTraceSerializer.serializeRequest([span])));
  const attributes = payload.resourceSpans[0].scopeSpans[0].spans[0].attributes;
  console.log(span.name, JSON.stringify(attributes));
}
