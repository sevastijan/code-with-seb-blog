\pset footer off
SET max_parallel_workers_per_gather=0;
-- drift: index built on half of the topics, the rest arrives later
CREATE TABLE d (LIKE items); INSERT INTO d SELECT * FROM items WHERE topic < 250;
SELECT count(*) AS initial FROM d;
CREATE INDEX d_ivf ON d USING ivfflat (embedding vector_cosine_ops) WITH (lists=316);
\timing on
INSERT INTO d SELECT * FROM items WHERE topic >= 250;
\timing off
ANALYZE d; SET ivfflat.probes=5;
\o /dev/null
SELECT bench('drift_ivf_p5','SELECT id FROM d ORDER BY embedding <=> $1 LIMIT 10',200);
SET ivfflat.probes=18;
SELECT bench('drift_ivf_p18','SELECT id FROM d ORDER BY embedding <=> $1 LIMIT 10',200);
REINDEX INDEX d_ivf; SET ivfflat.probes=5;
SELECT bench('reindexed_ivf_p5','SELECT id FROM d ORDER BY embedding <=> $1 LIMIT 10',200);
\o
DROP INDEX d_ivf;
\echo halfvec
\timing on
CREATE INDEX items_hv ON items USING hnsw ((embedding::halfvec(384)) halfvec_cosine_ops);
\timing off
SELECT pg_size_pretty(pg_relation_size('items_hv'));
\o /dev/null
SELECT bench('hv_ef40','SELECT id FROM items ORDER BY embedding::halfvec(384) <=> $1::halfvec(384) LIMIT 10',200);
\o
DROP INDEX items_hv;
SELECT r.* FROM (VALUES ('drift_ivf_p5'),('drift_ivf_p18'),('reindexed_ivf_p5'),('hv_ef40')) x(a), report(a,'c_truth') r;
-- insert cost, 5000 rows
TRUNCATE d; INSERT INTO d SELECT * FROM items WHERE id<=50000;
CREATE INDEX di ON d USING ivfflat (embedding vector_cosine_ops) WITH (lists=224);
\echo insert 5000 ivf
\timing on
INSERT INTO d SELECT * FROM items WHERE id BETWEEN 50001 AND 55000;
\timing off
DROP INDEX di; DELETE FROM d WHERE id>50000; CREATE INDEX di ON d USING hnsw (embedding vector_cosine_ops);
\echo insert 5000 hnsw
\timing on
INSERT INTO d SELECT * FROM items WHERE id BETWEEN 50001 AND 55000;
\timing off
DROP INDEX di;
\echo hnsw build 50k at 64MB maintenance_work_mem, then 1500MB
SET maintenance_work_mem='64MB';
\timing on
CREATE INDEX di ON d USING hnsw (embedding vector_cosine_ops);
\timing off
DROP INDEX di; SET maintenance_work_mem='1500MB';
\timing on
CREATE INDEX di ON d USING hnsw (embedding vector_cosine_ops);
