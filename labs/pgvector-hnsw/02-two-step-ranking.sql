\pset footer off
\o /dev/null
SET hnsw.ef_search=100;
SET enable_indexscan=off;
SELECT bench('t_base','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',100);
SELECT bench('t_boost','SELECT id FROM items ORDER BY (embedding <=> $1) - CASE WHEN kind=3 THEN 0.05 ELSE 0 END LIMIT 10',100);
SELECT bench('t_least','SELECT id FROM items ORDER BY LEAST(embedding <=> $1, embedding_b <=> $1) LIMIT 10',100);
SELECT bench('t_first','SELECT id FROM items ORDER BY (kind=3) DESC, embedding <=> $1 LIMIT 10',100);
RESET enable_indexscan;
SELECT bench('i_base','SELECT id FROM items ORDER BY embedding <=> $1 LIMIT 10',100);
SET hnsw.ef_search=50;
SELECT bench('i_boost50','WITH c AS MATERIALIZED (SELECT id,kind,embedding <=> $1 d FROM items ORDER BY embedding <=> $1 LIMIT 50) SELECT id FROM c ORDER BY d - CASE WHEN kind=3 THEN 0.05 ELSE 0 END LIMIT 10',100);
SET hnsw.ef_search=100;
SELECT bench('i_boost100','WITH c AS MATERIALIZED (SELECT id,kind,embedding <=> $1 d FROM items ORDER BY embedding <=> $1 LIMIT 100) SELECT id FROM c ORDER BY d - CASE WHEN kind=3 THEN 0.05 ELSE 0 END LIMIT 10',100);
SELECT bench('i_first100','WITH c AS MATERIALIZED (SELECT id,kind,embedding <=> $1 d FROM items ORDER BY embedding <=> $1 LIMIT 100) SELECT id FROM c ORDER BY (kind=3) DESC, d LIMIT 10',100);
SET hnsw.ef_search=400;
SELECT bench('i_boost400','WITH c AS MATERIALIZED (SELECT id,kind,embedding <=> $1 d FROM items ORDER BY embedding <=> $1 LIMIT 400) SELECT id FROM c ORDER BY d - CASE WHEN kind=3 THEN 0.05 ELSE 0 END LIMIT 10',100);
SELECT bench('i_first400','WITH c AS MATERIALIZED (SELECT id,kind,embedding <=> $1 d FROM items ORDER BY embedding <=> $1 LIMIT 400) SELECT id FROM c ORDER BY (kind=3) DESC, d LIMIT 10',100);
CREATE INDEX items_b_hnsw ON items USING hnsw (embedding_b vector_cosine_ops);
SET hnsw.ef_search=100;
SELECT bench('i_least','WITH a AS MATERIALIZED (SELECT id, embedding <=> $1 d FROM items ORDER BY embedding <=> $1 LIMIT 50), b AS MATERIALIZED (SELECT id, embedding_b <=> $1 d FROM items ORDER BY embedding_b <=> $1 LIMIT 50) SELECT id FROM (SELECT id,min(d) d FROM (TABLE a UNION ALL TABLE b) u GROUP BY id) z ORDER BY d LIMIT 10',100);
SELECT bench('i_dedupe_eq','SELECT id FROM items WHERE kind=3 ORDER BY embedding <=> $1 LIMIT 10',100);
\o
SELECT r.* FROM (VALUES ('t_base','t_base'),('i_base','t_base'),('t_boost','t_boost'),('i_boost50','t_boost'),('i_boost100','t_boost'),('i_boost400','t_boost'),('t_first','t_first'),('i_first100','t_first'),('i_first400','t_first'),('t_least','t_least'),('i_least','t_least')) x(a,b), report(a,b) r;
SELECT v AS q FROM queries WHERE qid=7 \gset
SET enable_seqscan=off;
EXPLAIN (ANALYZE,COSTS OFF,TIMING OFF) SELECT id FROM items ORDER BY embedding <=> :'q', id LIMIT 10;
RESET enable_seqscan;
EXPLAIN SELECT id FROM items ORDER BY embedding <=> :'q', id LIMIT 10;
EXPLAIN SELECT id FROM items ORDER BY embedding <=> :'q' LIMIT 10;
-- crossover on small tables
\echo crossover
DO $$ DECLARE n int; r text; q vector; ln text; BEGIN SELECT v INTO q FROM queries WHERE qid=7;
FOREACH n IN ARRAY ARRAY[200,500,1000,2000,5000,10000] LOOP
 EXECUTE 'DROP TABLE IF EXISTS s'; EXECUTE format('CREATE TABLE s AS SELECT id,embedding FROM items LIMIT %s',n);
 EXECUTE 'CREATE INDEX s_h ON s USING hnsw (embedding vector_cosine_ops)'; EXECUTE 'ANALYZE s'; r:='';
 FOR ln IN EXECUTE 'EXPLAIN (ANALYZE) SELECT id FROM s ORDER BY embedding <=> $1 LIMIT 10' USING q LOOP IF ln ~ 'Scan|Execution' THEN r:=r||' | '||substr(regexp_replace(ln,'\s+',' ','g'),1,60); END IF; END LOOP;
 RAISE NOTICE '% %',n,r; END LOOP; END $$;
