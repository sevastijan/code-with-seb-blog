\pset format unaligned
\t on
SELECT v AS q FROM queries WHERE qid=7 \gset
SET hnsw.ef_search=100;
\echo '### 01 baseline'
SELECT id FROM items ORDER BY embedding <=> :'q' LIMIT 10 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM items ORDER BY embedding <=> :'q' LIMIT 10 ;
\echo '### 02 similarity DESC'
SELECT id, 1 - (embedding <=> :'q') AS sim FROM items ORDER BY sim DESC LIMIT 10 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id, 1 - (embedding <=> :'q') AS sim FROM items ORDER BY sim DESC LIMIT 10 ;
\echo '### 03 distance DESC (farthest)'
SELECT id FROM items ORDER BY embedding <=> :'q' DESC LIMIT 10 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM items ORDER BY embedding <=> :'q' DESC LIMIT 10 ;
\echo '### 04 wrong operator'
SELECT id FROM items ORDER BY embedding <-> :'q' LIMIT 10 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM items ORDER BY embedding <-> :'q' LIMIT 10 ;
\echo '### 05 business key first'
SELECT id FROM items ORDER BY (kind = 3) DESC, embedding <=> :'q' LIMIT 10 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM items ORDER BY (kind = 3) DESC, embedding <=> :'q' LIMIT 10 ;
\echo '### 06 tie-breaker second'
SELECT id FROM items ORDER BY embedding <=> :'q', id LIMIT 10 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM items ORDER BY embedding <=> :'q', id LIMIT 10 ;
\echo '### 07 LEAST of two vectors'
SELECT id FROM items ORDER BY LEAST(embedding <=> :'q', embedding_b <=> :'q') LIMIT 10 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM items ORDER BY LEAST(embedding <=> :'q', embedding_b <=> :'q') LIMIT 10 ;
\echo '### 08 boost in expression'
SELECT id FROM items ORDER BY (embedding <=> :'q') - CASE WHEN kind = 3 THEN 0.1 ELSE 0 END LIMIT 10 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM items ORDER BY (embedding <=> :'q') - CASE WHEN kind = 3 THEN 0.1 ELSE 0 END LIMIT 10 ;
\echo '### 09 no LIMIT'
SELECT id FROM items ORDER BY embedding <=> :'q' \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM items ORDER BY embedding <=> :'q' ;
\echo '### 10 cast on column'
SELECT id FROM items ORDER BY embedding::halfvec(384) <=> (:'q')::halfvec(384) LIMIT 10 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM items ORDER BY embedding::halfvec(384) <=> (:'q')::halfvec(384) LIMIT 10 ;
\echo '### 11 query vector from subquery'
SELECT id FROM items ORDER BY embedding <=> (SELECT v FROM queries WHERE qid = 7) LIMIT 10 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM items ORDER BY embedding <=> (SELECT v FROM queries WHERE qid = 7) LIMIT 10 ;
\echo '### 12 query vector from cross join'
SELECT i.id FROM items i, queries q WHERE q.qid = 7 ORDER BY i.embedding <=> q.v LIMIT 10 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT i.id FROM items i, queries q WHERE q.qid = 7 ORDER BY i.embedding <=> q.v LIMIT 10 ;
\echo '### 13 distance threshold, no order'
SELECT id FROM items WHERE embedding <=> :'q' < 0.3 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM items WHERE embedding <=> :'q' < 0.3 ;
\echo '### 14 two-step'
WITH c AS MATERIALIZED (SELECT id, kind, embedding <=> :'q' AS d FROM items ORDER BY embedding <=> :'q' LIMIT 100) SELECT id FROM c ORDER BY (kind = 3) DESC, d LIMIT 10 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) WITH c AS MATERIALIZED (SELECT id, kind, embedding <=> :'q' AS d FROM items ORDER BY embedding <=> :'q' LIMIT 100) SELECT id FROM c ORDER BY (kind = 3) DESC, d LIMIT 10 ;
\echo '### 15 LIMIT 5000'
SELECT id FROM items ORDER BY embedding <=> :'q' LIMIT 5000 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM items ORDER BY embedding <=> :'q' LIMIT 5000 ;
\echo '### 16 alias in order by'
SELECT id, embedding <=> :'q' AS d FROM items ORDER BY d LIMIT 10 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id, embedding <=> :'q' AS d FROM items ORDER BY d LIMIT 10 ;
\echo '### 17 round()'
SELECT id FROM items ORDER BY round((embedding <=> :'q')::numeric, 4) LIMIT 10 \g /dev/null
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM items ORDER BY round((embedding <=> :'q')::numeric, 4) LIMIT 10 ;
