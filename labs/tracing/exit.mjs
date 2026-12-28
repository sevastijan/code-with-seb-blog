/**
 * Experiment 3: which spans reach the collector when the process stops?
 * Starts a real HTTP receiver and child processes that end in different ways.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const COUNTS = { few: 50, burst: 5_000 };

/** Child: creates spans with the batch processor and stops the way it is told to. */
async function child(mode, count) {
  const { BatchSpanProcessor, TracerProvider } = await import('@opentelemetry/sdk-trace');
  const { OTLPTraceExporter } = await import('@opentelemetry/exporter-trace-otlp-http');
  const provider = new TracerProvider({
    spanProcessors: [new BatchSpanProcessor({ exporter: new OTLPTraceExporter({ url: process.env.LAB_URL }) })],
  });
  const tracer = provider.getTracer('lab');
  for (let i = 0; i < count; i++) tracer.startSpan(`span ${i}`).end();
  if (mode === 'shutdown') await provider.shutdown();
  process.exit(0);
}

/** Parent: counts the spans that arrive for one child. */
async function run(mode, count) {
  let received = 0;
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const part of req) body += part;
    for (const r of JSON.parse(body).resourceSpans) for (const s of r.scopeSpans) received += s.spans.length;
    res.writeHead(200, { 'content-type': 'application/json' }).end('{}');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const process_ = spawn(process.execPath, [fileURLToPath(import.meta.url), mode, String(count)], {
    env: { PATH: process.env.PATH, LAB_URL: `http://127.0.0.1:${server.address().port}/v1/traces` },
    stdio: 'inherit',
  });
  await new Promise((resolve) => process_.on('exit', resolve));
  server.closeAllConnections();
  server.close();
  return received;
}

if (process.argv[2]) await child(process.argv[2], Number(process.argv[3]));
else {
  const rows = [];
  for (const count of Object.values(COUNTS)) for (const mode of ['exit', 'shutdown']) {
    rows.push({ mode, created: count, received: await run(mode, count) });
  }
  console.table(rows);
}
