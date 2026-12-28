-- The queries from the article must use their index
drop table if exists t; create table t (id int, embedding vector(768));
insert into t select i, (select array_agg(random() - .5) from generate_series(1, 768) where i > 0)::real[]::vector from generate_series(1, 5000) i;
create index t_half on t using hnsw ((embedding::halfvec(768)) halfvec_cosine_ops);
create index t_bits on t using hnsw ((binary_quantize(embedding)::bit(768)) bit_hamming_ops);
analyze t; set hnsw.ef_search = 100;
select embedding as one from t where id = 1 \gset
explain (costs off) select id from t order by embedding::halfvec(768) <=> (:'one')::halfvec(768) limit 10;
explain (costs off) select id from (select id, embedding from t order by binary_quantize(embedding)::bit(768) <~> binary_quantize((:'one')::vector) limit 100) c order by embedding <=> (:'one')::vector limit 10;
select count(*) as candidates from (select id from t order by binary_quantize(embedding)::bit(768) <~> binary_quantize((:'one')::vector) limit 100) c;
create table too_long (e vector(3072)); create index on too_long using hnsw (e vector_cosine_ops);
create index on too_long using hnsw ((e::halfvec(3072)) halfvec_cosine_ops);
drop table t, too_long;
