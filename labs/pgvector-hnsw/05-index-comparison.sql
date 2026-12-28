\pset footer off
\o /dev/null
SET max_parallel_workers_per_gather=0;
SET enable_indexscan=off;
SELECT bench('c_truth','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
SELECT bench('x_100','SELECT id FROM items WHERE bucket < 100 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('x_1000','SELECT id FROM items WHERE bucket < 1000 ORDER BY embedding <=> $1 LIMIT 10',100);
RESET enable_indexscan;
SET hnsw.ef_search=10;
SELECT bench('h16_ef010','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
SET hnsw.ef_search=40;
SELECT bench('h16_ef040','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
SET hnsw.ef_search=100;
SELECT bench('h16_ef100','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
SET hnsw.ef_search=200;
SELECT bench('h16_ef200','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
DROP INDEX items_hnsw;
\o
\echo ivf100
\timing on
CREATE INDEX ix ON items USING ivfflat (embedding vector_cosine_ops) WITH (lists=100);
\timing off
SELECT pg_size_pretty(pg_relation_size('ix'));
\o /dev/null
SET ivfflat.probes=1;
SELECT bench('ivf100_p001','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
SET ivfflat.probes=3;
SELECT bench('ivf100_p003','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
SET ivfflat.probes=10;
SELECT bench('ivf100_p010','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
SET ivfflat.probes=30;
SELECT bench('ivf100_p030','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
\o
DROP INDEX ix;
\echo ivf316
\timing on
CREATE INDEX ix ON items USING ivfflat (embedding vector_cosine_ops) WITH (lists=316);
\timing off
SELECT pg_size_pretty(pg_relation_size('ix'));
\o /dev/null
SET ivfflat.probes=1;
SELECT bench('ivf316_p001','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
SET ivfflat.probes=5;
SELECT bench('ivf316_p005','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
SET ivfflat.probes=18;
SELECT bench('ivf316_p018','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
SET ivfflat.probes=50;
SELECT bench('ivf316_p050','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
\o
DROP INDEX ix;
\echo h32
\timing on
CREATE INDEX ix ON items USING hnsw (embedding vector_cosine_ops) WITH (m=32,ef_construction=128);
\timing off
SELECT pg_size_pretty(pg_relation_size('ix'));
\o /dev/null
SET hnsw.ef_search=10;
SELECT bench('h32_ef010','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
SET hnsw.ef_search=40;
SELECT bench('h32_ef040','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
SET hnsw.ef_search=100;
SELECT bench('h32_ef100','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',200);
\o
DROP INDEX ix;
SELECT r.* FROM (SELECT DISTINCT exp a FROM results WHERE exp ~ '^(h16|h32|ivf)') x, report(a,'c_truth') r ORDER BY 1;
SELECT * FROM report('x_100','tf_100') UNION ALL SELECT * FROM report('x_1000','tf_1000') UNION ALL SELECT * FROM report('c_truth','c_truth');
