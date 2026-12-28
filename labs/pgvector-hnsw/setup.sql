CREATE TABLE items (id int PRIMARY KEY, bucket int, topic int, kind int, embedding vector(384), embedding_b vector(384));
CREATE TABLE queries (qid int PRIMARY KEY, topic int, v vector(384));
\copy items FROM '/tmp/items.tsv'
\copy queries FROM '/tmp/queries.tsv'
VACUUM ANALYZE items; ANALYZE queries;
CREATE TABLE results (exp text, qid int, ids int[], ms float8, PRIMARY KEY (exp, qid));
-- Runs one query template for every held-out query vector; warms up on the first 20.
CREATE FUNCTION bench(p_exp text, p_sql text, p_n int DEFAULT 200) RETURNS void LANGUAGE plpgsql AS $$
DECLARE q record; t timestamptz; r int[]; s text;
BEGIN
  DELETE FROM results WHERE exp = p_exp;
  s := 'SELECT array_agg(id) FROM (' || p_sql || ') x';
  FOR q IN SELECT * FROM queries WHERE qid <= 20 ORDER BY qid LOOP EXECUTE s INTO r USING q.v, q.topic; END LOOP;
  FOR q IN SELECT * FROM queries WHERE qid <= p_n ORDER BY qid LOOP
    t := clock_timestamp(); EXECUTE s INTO r USING q.v, q.topic;
    INSERT INTO results VALUES (p_exp, q.qid, COALESCE(r,'{}'), extract(epoch FROM clock_timestamp()-t)*1000);
  END LOOP;
END $$;
-- Recall is computed against an exact run stored under p_truth.
CREATE FUNCTION report(p_exp text, p_truth text) RETURNS TABLE(exp text, avg_rows numeric, min_rows int, short_pct numeric, recall numeric, p50 numeric, p95 numeric) LANGUAGE sql AS $$
 SELECT p_exp, round(avg(cardinality(a.ids)),1), min(cardinality(a.ids)), round(100.0*avg((cardinality(a.ids)<cardinality(b.ids))::int),0),
  round(avg((SELECT count(*) FROM unnest(b.ids) i WHERE i = ANY(a.ids))::numeric/NULLIF(cardinality(b.ids),0)),3),
  round(percentile_cont(.5) WITHIN GROUP (ORDER BY a.ms)::numeric,2), round(percentile_cont(.95) WITHIN GROUP (ORDER BY a.ms)::numeric,2)
 FROM results a JOIN results b USING (qid) WHERE a.exp=p_exp AND b.exp=p_truth $$;
\timing on
CREATE INDEX items_hnsw ON items USING hnsw (embedding vector_cosine_ops);
\timing off
SELECT pg_size_pretty(pg_relation_size('items_hnsw')) hnsw, pg_size_pretty(pg_total_relation_size('items')) total;
