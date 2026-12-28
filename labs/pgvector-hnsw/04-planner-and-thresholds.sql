\pset footer off
\o /dev/null
CREATE INDEX items_bucket ON items (bucket); CREATE INDEX items_topic ON items (topic); ANALYZE items;
SET max_parallel_workers_per_gather=0; SET hnsw.iterative_scan=strict_order;
SELECT bench('p_1000','SELECT id FROM items WHERE bucket < 1000 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('p_100','SELECT id FROM items WHERE bucket < 100 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('p_10','SELECT id FROM items WHERE bucket < 10 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('p_far','SELECT id FROM items WHERE topic = ($2+137)%500 ORDER BY embedding <=> $1 LIMIT 10',100);
CREATE INDEX items_part ON items USING hnsw (embedding vector_cosine_ops) WHERE bucket < 1000;
SELECT bench('part_1000','SELECT id FROM items WHERE bucket < 1000 ORDER BY embedding <=> $1 LIMIT 10',100);
\o
SELECT r.* FROM (VALUES ('p_1000','tf_1000'),('p_100','tf_100'),('p_10','tf_10'),('p_far','tf_far'),('part_1000','tf_1000')) x(a,b), report(a,b) r;
SELECT pg_size_pretty(pg_relation_size('items_part'));
SELECT v AS q FROM queries WHERE qid=7 \gset
\pset format unaligned
\t on
EXPLAIN (ANALYZE,COSTS OFF,TIMING OFF) SELECT id FROM items WHERE bucket<1000 ORDER BY embedding <=> :'q' LIMIT 10;
DROP INDEX items_part;
\echo '--- planner picks'
EXPLAIN (ANALYZE,TIMING OFF) SELECT id FROM items WHERE bucket<1000 ORDER BY embedding <=> :'q' LIMIT 10;
EXPLAIN (ANALYZE,TIMING OFF) SELECT id FROM items WHERE bucket<100 ORDER BY embedding <=> :'q' LIMIT 10;
EXPLAIN (ANALYZE,TIMING OFF) SELECT id FROM items WHERE bucket<10 ORDER BY embedding <=> :'q' LIMIT 10;
\echo '--- distance filter: off / strict / CTE'
SET hnsw.iterative_scan=off;
EXPLAIN (ANALYZE,COSTS OFF,TIMING OFF,BUFFERS) SELECT id FROM items WHERE embedding <=> :'q' < 0.05 ORDER BY embedding <=> :'q' LIMIT 10;
SET hnsw.iterative_scan=strict_order;
EXPLAIN (ANALYZE,COSTS OFF,TIMING OFF,BUFFERS) SELECT id FROM items WHERE embedding <=> :'q' < 0.05 ORDER BY embedding <=> :'q' LIMIT 10;
EXPLAIN (ANALYZE,COSTS OFF,TIMING OFF,BUFFERS) WITH n AS MATERIALIZED (SELECT id, embedding <=> :'q' AS distance FROM items ORDER BY embedding <=> :'q' LIMIT 10) SELECT id FROM n WHERE distance < 0.05 ORDER BY distance;
\echo '--- join filter'
CREATE TABLE allowed AS SELECT id FROM items WHERE bucket<1000; CREATE UNIQUE INDEX ON allowed(id); ANALYZE allowed;
EXPLAIN (ANALYZE,COSTS OFF,TIMING OFF) SELECT i.id FROM items i WHERE i.id IN (SELECT id FROM allowed) ORDER BY i.embedding <=> :'q' LIMIT 10;
SET hnsw.iterative_scan=off;
EXPLAIN (ANALYZE,COSTS OFF,TIMING OFF) SELECT i.id FROM items i WHERE i.id IN (SELECT id FROM allowed) ORDER BY i.embedding <=> :'q' LIMIT 10;
