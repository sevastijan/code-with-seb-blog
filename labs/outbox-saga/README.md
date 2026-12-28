# Outbox and saga lab

Scripts behind the series on the transactional outbox and the saga pattern.

Recorded on 2026-12-28 with Postgres 16.16, Redis 7.0.15, Node 22.24 and `pg`
8.23.1 on a Linux machine with 4 CPUs and 16 GB. Scripts 02, 04 and 06 were
repeated on Postgres 19.0 (02 with 8,000 events). Kill moments, delays and thread timing are random, so
expect the same pattern and different counts.

A Redis stream plays the message broker. "Services" in the saga tests are
functions that commit on their own. A real network adds more ways to fail.

## Run

Needs Node 20 or newer, `psql` and `pgbench`, and Docker unless you pass your
own servers. The scripts drop and create tables, so use an empty database.

```bash
bash labs/outbox-saga/run.sh
LAB_DB=postgresql://... LAB_REDIS=redis://... bash labs/outbox-saga/run.sh
```

## Files

- `01-crash.mjs` orders and events after 100 kills, for three ways to publish
- `02-missed-rows.mjs` events that a relay never sees, for four queries
- `03-relays.mjs` one to eight relays: speed, duplicates, order
- `04-long-transaction.mjs` cost of a poll while another transaction is open
- `05-wake-up.mjs` delay with polling and with `LISTEN/NOTIFY`
- `06-notify-throughput.sh` commits per second with and without `NOTIFY`
- `07-saga-crash.mjs` half-finished and repeated steps after 100 kills
- `08-saga-undo.mjs` restoring a value against giving units back
- `09-saga-late-charge.mjs` a charge that arrives after its cancel
