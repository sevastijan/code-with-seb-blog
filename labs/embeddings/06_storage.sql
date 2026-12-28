-- Table and index size for 20,000 random vectors in pgvector
create extension if not exists vector;
do $$ declare t text; begin
  foreach t in array array['vector(1536)','vector(768)','vector(384)','vector(256)','halfvec(1536)','halfvec(768)','bit(768)'] loop
    execute 'drop table if exists s'; execute format('create table s (id int, e %s)', t);
    if t like 'bit%' then execute 'insert into s select i, (select string_agg((random() < .5)::int::text, '''') from generate_series(1, 768) where i > 0)::bit(768) from generate_series(1, 20000) i';
    else execute format('insert into s select i, (select array_agg(random()) from generate_series(1, %s) where i > 0)::real[]::vector::%s from generate_series(1, 20000) i', substring(t from '\d+'), t); end if;
    execute format('create index si on s using hnsw (e %s)', case when t like 'bit%' then 'bit_hamming_ops' when t like 'half%' then 'halfvec_cosine_ops' else 'vector_cosine_ops' end);
    raise notice '% table % MB, index % MB', rpad(t, 14), round(pg_total_relation_size('s') / 1e6 - pg_relation_size('si') / 1e6), round(pg_relation_size('si') / 1e6);
  end loop; end $$;
