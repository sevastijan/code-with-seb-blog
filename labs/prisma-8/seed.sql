-- Same rows for both clients. Run before every script.
TRUNCATE "Author", "Post" RESTART IDENTITY CASCADE;
INSERT INTO "Author" (email, name)
  SELECT 'author' || n || '@example.com', 'Author ' || n FROM generate_series(1, 50) n;
INSERT INTO "Post" (title, status, views, reads, price, "eventDay", "authorId", "updatedAt")
  SELECT t, 'PUBLISHED', 10, 5, 19.90, '2027-01-15', 1 + (o % 3), now()
  FROM unnest(ARRAY['Save 50% today','Save 500 files','user_id explained','userXid explained','Plain post','Another post'])
  WITH ORDINALITY AS x(t, o);
