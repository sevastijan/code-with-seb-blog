# OWASP lab

Scripts behind the two articles on the OWASP Top 10 for LLM and agentic
applications. No API key is needed: the model is replaced by code that always
does what an attacker would want.

Recorded on 2026-12-28 with Node 22.24, marked 18.4.4, markdown-it 15.2.2,
showdown 2.1.0, react-markdown 10.1.0, Streamdown 2.8.4, DOMPurify 3.5.2 and
Chromium from Playwright 1.63.

## Run

```bash
cd labs/owasp
npm install && npx playwright install chromium
bash 01-tool-ids.sh   # downloads three packages, runs none of their code
npm run render
npm test
```

## Files

- `01-tool-ids.sh` what "LLM06" means in garak, DeepTeam and promptfoo
- `02-render.mjs` one hostile answer in Markdown libraries, observed in Chromium
- `03-ten-risks.test.mjs` one test per LLM Top 10 2026 entry, naive and fixed
- `gate.mjs` the policy gate between an agent and its tools
- `04-agent-gate.test.mjs` ten attacks it stops and six variations it does not
