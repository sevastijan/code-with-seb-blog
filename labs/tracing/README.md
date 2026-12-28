# Traces of AI agents

Run with Node 22.15 or newer. No model and no account is needed: model calls are simulated, and spans go to memory or to a local HTTP server.

```bash
npm install
```

| File | What it does | Command |
|---|---|---|
| `trace-size.mjs` | Size of one run's trace: metadata only, references, new messages only, full history on each call | `node trace-size.mjs` |
| `sampling.mjs` | Failed runs that survive head and tail sampling, simulated with assumed rates | `node sampling.mjs` |
| `context-queue.mjs` | A trace that breaks in two at a queue, and the fix | `node context-queue.mjs` |
| `streaming.mjs` | A span that ends when the stream starts, compared with one that ends with it | `node streaming.mjs` |
| `exit.mjs` | Spans that arrive at a collector when the process stops | `node exit.mjs` |
| `overhead.mjs` | Time the SDK needs for one span | `node overhead.mjs` |
| `structured-attribute.mjs` | A structured attribute value with SDK 3 | `node structured-attribute.mjs` |
| `sdk-2/structured-attribute.mjs` | The same value with SDK 2 (own `npm install`) | `node structured-attribute.mjs` |

Measured on 2026-12-28 with OpenTelemetry JS SDK 3.2.0, API 1.10.0 and Node 22.24.
