# Broken streams lab

A fake server that breaks model streams in five ways, four clients that read them, and a test of
"continue from where you left off". Recorded on 2026-12-28 with Node.js 22 and Python 3.13.

```bash
cd labs/stream-errors
npm install
node 01_broken_streams.mjs      # what four clients report, no key needed
node 02_half_a_json.mjs         # a refund object cut after every character
node 03_guarded_reader.mjs      # the reader from the post against the same server

pip install -r requirements.txt
export OPENROUTER_API_KEY=...
export LAB_BUDGET_USD=0.2       # paid models are refused without it
python 04_continue.py anthropic/claude-haiku-5.5 --texts
```

The last script uses the client in `labs/prompt-chaining/llm.py`, which stores every answer locally.
