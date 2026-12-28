# AI inventory lab

Code behind the series on the EU AI Act for software teams. `check.mjs` compares a list of AI features
(`ai-inventory.json`) with the code that calls models, and fails when they don't match.

Recorded on 2026-12-28 with Node.js 22.24. No packages, no network, no model.

The script checks that somebody answered the questions. It doesn't check that the answers are right, and it is
not legal advice. The sample project has five mistakes on purpose.

```bash
npm run check   # shows the five problems of the sample
npm test        # twelve tests
```
