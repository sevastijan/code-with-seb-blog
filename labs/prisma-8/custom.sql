-- Objects that Prisma 7 projects add by hand to migration.sql
CREATE VIEW published AS SELECT id, title FROM "Post" WHERE status = 'PUBLISHED';
ALTER TABLE "Post" ADD CONSTRAINT price_positive CHECK (price >= 0);
CREATE UNIQUE INDEX one_title_per_author ON "Post" ("authorId", title) WHERE status = 'PUBLISHED';
