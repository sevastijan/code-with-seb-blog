-- Exact results for every filter, used as the reference for recall.
\o /dev/null
DROP INDEX IF EXISTS items_b_hnsw;
SET enable_indexscan=off;
SELECT bench('tf_5000','SELECT id FROM items WHERE bucket < 5000 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('tf_1000','SELECT id FROM items WHERE bucket < 1000 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('tf_100','SELECT id FROM items WHERE bucket < 100 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('tf_10','SELECT id FROM items WHERE bucket < 10 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('tf_far','SELECT id FROM items WHERE topic = ($2+137)%500 ORDER BY embedding <=> $1 LIMIT 10',100);
RESET enable_indexscan;
\o /dev/null
SET max_parallel_workers_per_gather=0;
SET hnsw.iterative_scan=off; SET enable_seqscan=off; SET enable_bitmapscan=off;
SELECT bench('f_5000_off','SELECT id FROM items WHERE bucket < 5000 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_1000_off','SELECT id FROM items WHERE bucket < 1000 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_100_off','SELECT id FROM items WHERE bucket < 100 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_10_off','SELECT id FROM items WHERE bucket < 10 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_far_off','SELECT id FROM items WHERE topic = ($2+137)%500 ORDER BY embedding <=> $1 LIMIT 10',100);
SET hnsw.iterative_scan=strict_order; SET enable_seqscan=off; SET enable_bitmapscan=off;
SELECT bench('f_5000_strict_order','SELECT id FROM items WHERE bucket < 5000 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_1000_strict_order','SELECT id FROM items WHERE bucket < 1000 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_100_strict_order','SELECT id FROM items WHERE bucket < 100 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_10_strict_order','SELECT id FROM items WHERE bucket < 10 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_far_strict_order','SELECT id FROM items WHERE topic = ($2+137)%500 ORDER BY embedding <=> $1 LIMIT 10',100);
SET hnsw.iterative_scan=relaxed_order; SET enable_seqscan=off; SET enable_bitmapscan=off;
SELECT bench('f_5000_relaxed_order','SELECT id FROM items WHERE bucket < 5000 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_1000_relaxed_order','SELECT id FROM items WHERE bucket < 1000 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_100_relaxed_order','SELECT id FROM items WHERE bucket < 100 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_10_relaxed_order','SELECT id FROM items WHERE bucket < 10 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_far_relaxed_order','SELECT id FROM items WHERE topic = ($2+137)%500 ORDER BY embedding <=> $1 LIMIT 10',100);
SET hnsw.iterative_scan=strict_order; SET hnsw.max_scan_tuples=200000; SET hnsw.scan_mem_multiplier=8;
SELECT bench('f_100_strict_200k','SELECT id FROM items WHERE bucket < 100 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_10_strict_200k','SELECT id FROM items WHERE bucket < 10 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_far_strict_200k','SELECT id FROM items WHERE topic = ($2+137)%500 ORDER BY embedding <=> $1 LIMIT 10',100);
RESET hnsw.max_scan_tuples; RESET hnsw.scan_mem_multiplier; SET hnsw.iterative_scan=off; SET hnsw.ef_search=400;
SELECT bench('f_1000_ef400','SELECT id FROM items WHERE bucket < 1000 ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('f_100_ef400','SELECT id FROM items WHERE bucket < 100 ORDER BY embedding <=> $1 LIMIT 10',100);
\o
\pset footer off
SELECT r.* FROM (SELECT DISTINCT exp a, 'tf_'||split_part(exp,'_',2) b FROM results WHERE exp LIKE 'f\_%') x, report(a,b) r ORDER BY 1;
SELECT avg(c), min(c) FROM (SELECT count(*) c FROM items GROUP BY topic) x;
