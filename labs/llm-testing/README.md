# LLM testing lab

Scripts behind the series on ordinary tests around a language model.

Recorded on 2026-12-28 with Node 22.24. No dependencies, and no paid model:
the recordings come from two free models on OpenRouter.

## Run

```bash
cd labs/llm-testing
node --test                          # all tests, no network
node 01-break-it.mjs                 # one mistake at a time
node 01-break-it.mjs prompt.test.mjs # the same with the test of the prompt format
LAB_CLIENT=./client-first.mjs node --test handwritten.test.mjs   # passes
LAB_CLIENT=./client-first.mjs node --test recorded.test.mjs      # 8 of 13 fail
```

`02-record.mjs` makes new recordings and needs a key for OpenRouter in the
`authorization` header. Free models are often busy, so repeat it for single
cases: `node 02-record.mjs stream`.

## Files

- `assistant.mjs`, `assistant.test.mjs` the assistant from part 1 and its tests
- `prompt.test.mjs` the prompt and the parser speak about the same fields
- `01-break-it.mjs` 24 mistakes for the tests to find
- `client.mjs` translates the API, `client-first.mjs` is the version with bugs
- `handwritten.test.mjs`, `recorded.test.mjs` the same client, two kinds of fakes
- `recording.mjs` the recorder, `recordings/` nine real replies without account data
