# Circuit breaker lab

The breaker from the articles, an outage test, and simulations of when to open it.
Recorded on 2026-12-28 with Node.js 22 and opossum 10.0.0.

```bash
cd labs/circuit-breaker && npm install && for f in 0*.js; do node "$f"; done
```

- `breaker.js` the circuit breaker, `llm.js` the first-event deadline for streams
- `01_hanging.js` a hanging dependency next to unrelated requests
- `02_policies.js` false alarms and detection time, `07_in_a_row.js` partial failures
- `03_opossum.js` defaults of opossum, `04_half_open.js` checks for `breaker.js`
- `05_llm.js` slow calls and many servers, `06_first_event.js` checks for `llm.js`
