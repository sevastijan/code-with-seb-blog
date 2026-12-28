/** The same attribute with SDK 2: an array of objects is not accepted, and nothing is thrown. */
import { InMemorySpanExporter, SimpleSpanProcessor, BasicTracerProvider } from '@opentelemetry/sdk-trace-base';

const exporter = new InMemorySpanExporter();
const provider = new BasicTracerProvider({ spanProcessors: [new SimpleSpanProcessor(exporter)] });
const messages = [{ role: 'user', parts: [{ type: 'text', content: 'Where is order 42?' }] }];
provider.getTracer('lab').startSpan('structured', { attributes: { 'gen_ai.input.messages': messages, 'gen_ai.request.model': 'example' } }).end();
console.log(exporter.getFinishedSpans()[0].attributes);
