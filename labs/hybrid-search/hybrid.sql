with vector_hits as (
  select id, row_number() over (order by distance) as pos
  from (
    select id, embedding <=> $1::vector as distance
    from docs
    order by distance
    limit 100
  ) v
),
word_hits as (
  select id, row_number() over (order by score desc, id) as pos
  from (
    select id, ts_rank(search, query, 1) as score
    from docs,
      (select nullif(replace(plainto_tsquery('english', $2)::text, '&', '|'), '')::tsquery as query) q
    where search @@ query
    order by score desc, id
    limit 100
  ) w
)
select id,
  coalesce(1.0 / (60 + vector_hits.pos), 0) + coalesce(1.0 / (60 + word_hits.pos), 0) as score
from vector_hits
full join word_hits using (id)
order by score desc, id
limit 10
