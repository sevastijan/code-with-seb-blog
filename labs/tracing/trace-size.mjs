/**
 * How big is the trace of one agent run, depending on what is stored?
 *
 * Builds the same run four times and measures the OTLP JSON payload that an
 * exporter would send. The text is synthetic; only its length matters.
 */
import { SpanKind, context, trace } from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { InMemorySpanExporter, SimpleSpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace';
import { JsonTraceSerializer } from '@opentelemetry/otlp-transformer';

context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());

/** Stated assumptions: sizes in characters, plain English at about 4 characters per token. */
const SIZES = { system: 6_000, tools: 8_000, question: 400, answer: 600, toolCall: 200, toolResult: 4_000 };
const RUNS_PER_DAY = 10_000;

/** @param {string} tag @param {number} length @returns {string} filler text of an exact length */
const text = (tag, length) => `${tag} `.repeat(Math.ceil(length / (tag.length + 1))).slice(0, length);

/**
 * Attributes that carry content for one model call.
 * @param {'metadata'|'full'|'delta'|'reference'} mode
 * @param {{role: string, content: string}[]} history everything sent to the model
 * @param {number} seen messages already stored on an earlier span
 * @param {string} output
 */
function contentAttributes(mode, history, seen, output) {
  if (mode === 'metadata') return {};
  if (mode === 'reference') {
    return {
      'gen_ai.input.messages_ref': 's3://traces/2026-12-28/run-0001/step-input.json',
      'gen_ai.output.messages_ref': 's3://traces/2026-12-28/run-0001/step-output.json',
    };
  }
  const input = mode === 'full' ? history : history.slice(seen);
  return {
    'gen_ai.input.messages': JSON.stringify(input),
    'gen_ai.output.messages': JSON.stringify([{ role: 'assistant', content: output }]),
    ...(mode === 'full' || seen === 0
      ? { 'gen_ai.system_instructions': text('system', SIZES.system), 'gen_ai.tool.definitions': text('schema', SIZES.tools) }
      : {}),
  };
}

/** Records one run with the given number of model calls and returns its OTLP JSON size in bytes. */
function measure(mode, modelCalls) {
  const exporter = new InMemorySpanExporter();
  const provider = new TracerProvider({ spanProcessors: [new SimpleSpanProcessor({ exporter })] });
  const tracer = provider.getTracer('lab');
  const history = [{ role: 'user', content: text('question', SIZES.question) }];
  let seen = 0;

  tracer.startActiveSpan('invoke_agent support', { attributes: {
    'gen_ai.operation.name': 'invoke_agent', 'gen_ai.agent.name': 'support',
    'gen_ai.conversation.id': 'conv_0001', 'app.outcome': 'resolved', 'app.release': '2026.12.28-1',
  } }, (root) => {
    for (let call = 1; call <= modelCalls; call++) {
      const last = call === modelCalls;
      const output = last ? text('answer', SIZES.answer) : text('call', SIZES.toolCall);
      const span = tracer.startSpan('chat example-model', { kind: SpanKind.CLIENT, attributes: {
        'gen_ai.operation.name': 'chat', 'gen_ai.provider.name': 'example', 'gen_ai.request.model': 'example-model',
        'gen_ai.response.model': 'example-model-2026-12', 'gen_ai.response.id': `resp_${call}`,
        'gen_ai.response.finish_reasons': [last ? 'stop' : 'tool_calls'], 'gen_ai.prompt.name': 'support',
        'gen_ai.prompt.version': '14', 'gen_ai.usage.input_tokens': 4_000, 'gen_ai.usage.output_tokens': 50,
        ...contentAttributes(mode, history, seen, output),
      } });
      span.end();
      seen = history.length;
      history.push({ role: 'assistant', content: output });
      if (last) break;
      const result = text('row', SIZES.toolResult);
      const storesTool = mode === 'full' || mode === 'delta';
      tracer.startSpan('execute_tool search_orders', { attributes: {
        'gen_ai.operation.name': 'execute_tool', 'gen_ai.tool.name': 'search_orders', 'gen_ai.tool.call.id': `call_${call}`,
        // In delta mode the result is already the next model call's new input.
        ...(storesTool ? { 'gen_ai.tool.call.arguments': output } : {}),
        ...(mode === 'full' ? { 'gen_ai.tool.call.result': result } : {}),
      } }).end();
      history.push({ role: 'tool', content: result });
    }
    root.end();
  });
  return JsonTraceSerializer.serializeRequest(exporter.getFinishedSpans()).byteLength;
}

const rows = [];
for (const calls of [3, 6, 12, 24]) {
  const row = { 'model calls': calls };
  for (const mode of ['metadata', 'reference', 'delta', 'full']) row[`${mode} KB`] = +(measure(mode, calls) / 1000).toFixed(1);
  row['full / delta'] = +(row['full KB'] / row['delta KB']).toFixed(1);
  rows.push(row);
}
console.table(rows);
const twelve = rows.find((r) => r['model calls'] === 12);
console.log(`At ${RUNS_PER_DAY} runs of 12 model calls a day, GB per 30 days, before compression:`);
for (const mode of ['metadata', 'reference', 'delta', 'full']) {
  console.log(`  ${mode.padEnd(10)} ${(twelve[`${mode} KB`] * RUNS_PER_DAY * 30 / 1e6).toFixed(0)}`);
}
