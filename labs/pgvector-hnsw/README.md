# pgvector index lab

Data generator and SQL behind the series on vector indexes in Postgres.

Recorded on 2026-12-28 with Postgres 16.14 and pgvector 0.8.5, in Docker with
6 CPUs and 8 GB on an Apple M2 Pro. Not yet repeated on pgvector 1.0, where
iterative HNSW scans are on by default and `ivfflat.probes` defaults to
`sqrt(lists)`.

The data is synthetic: 100,000 unit vectors, 384 dimensions, 500 clusters of
uneven size, and 200 query vectors that are not in the table. Expect the same
plans and similar recall, and different milliseconds. Index builds are partly
random: between two full runs, recall for one setting moved by up to 0.03.

## Run

`gen.py` needs Python 3 and numpy. The runner starts its own container, removes
it at the end, and does not publish a port.

```bash
bash labs/pgvector-hnsw/run.sh
```

## Files

- `gen.py` creates `items.tsv` and `queries.tsv`
- `setup.sql` loads the data and defines `bench()` and `report()`
- `01-query-shapes.sql` plans for each query shape
- `02-two-step-ranking.sql` candidates first, business rule second
- `03-filters.sql` filtered search with each iterative scan mode
- `04-planner-and-thresholds.sql` planner choice, partial index, distance filter, join
- `05-index-comparison.sql` HNSW and IVFFlat: recall, latency, build, size
- `06-drift-halfvec-inserts.sql` stale IVFFlat centers, `halfvec`, insert cost
