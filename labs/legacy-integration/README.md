# Legacy integration lab

Scripts behind the series on working with an old system.

Recorded on 2026-12-28 with Node 26.15 and Postgres 16.16 on a Linux machine
with 4 CPUs and 16 GB. Node 26 is needed for `Temporal`.

## Run

Needs two empty Postgres databases for the last script. Every run creates new
schemas and removes nothing.

```bash
cd labs/legacy-integration && npm ci
node 01-values.mjs
node 02-round-trip.mjs
LAB_OLD_DB=postgresql://... LAB_NEW_DB=postgresql://... node 03-sync.mjs
ORDERS=20000 node 03-sync.mjs
```

## Files

- `translator.mjs` the anti-corruption layer from the article
- `01-values.mjs` what usual JavaScript makes of old values, next to the translator
- `02-round-trip.mjs` 100,000 random invoices to the old format and back
- `03-sync.mjs` three ways to keep a new table in step with an old one

## Limits

- The old format is invented. It collects habits that are common in exports from
  older business software: decimal commas, a minus at the end, local time.
- One write in a thousand fails in the sync test. Your number will differ, and
  the pattern will not.
