# Golden dataset: building and maintaining it

Run with Node 22 or newer. No packages, no model and no account. The traffic, the success rates and the results are invented and stand at the top of each file.

| File | What it does |
|---|---|
| `sampling.mjs` | Picks 50 cases at random, evenly per topic, or from failures, and compares what each set says |
| `wrong-labels.mjs` | What wrong expected answers do to a score, and what happens when they are copied from the current version |
| `reuse.mjs` | How far the best of many equal prompts scores above its real quality |
| `compare-versions.mjs` | Compares two runs only on the cases that did not change |
| `lint.mjs` | Finds missing fields, near duplicates, thin topics and cases that are also in the prompt |
| `example/` | Six cases with four mistakes on purpose, and a prompt that contains one of them |

```bash
node sampling.mjs
node lint.mjs example/cases.jsonl example/prompt.txt   # reports problems and exits with 1
```
