import { withSql, show } from "./count-sql.ts";
import { db } from "./src/db.ts";

const { Author, Post } = db.orm.public;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

await show("update, no such row", () => Author.where({ id: 9999 }).updateFirst({ name: "x" }));
await show("delete, no such row", () => Author.where({ id: 9999 }).deleteFirst());
await show("unique violation", () => Author.create({ email: "author1@example.com", name: "x" }));
await show("foreign key violation", () => Post.create({ title: "x", eventDay: "2027-01-15", authorId: 9999 }));
for (const q of ["50%", "user_id"])
  await show(`contains ${q}`, async () => (await Post.where((p) => p.title.like(`%${q}%`)).orderBy((p) => p.id.asc()).all()).map((p) => p.title));
await show("cursor 3, take 2, no skip", async () => (await Post.orderBy((p) => p.id.asc()).cursor({ id: 3 }).limit(2).all()).map((p) => p.id));
await show("count", () => Author.where({ id: 2 }).include("posts", (p) => p.count()).first());
await show("row as JSON", () => Post.where({ id: 1 }).first());
await show("runtime types", async () => {
  const p = (await Post.where({ id: 1 }).first())!;
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, (v as object)?.constructor?.name]));
});
await show("aggregate", async () => {
  const a = await Post.aggregate((agg) => ({ views: agg.sum("views"), reads: agg.sum("reads"), price: agg.sum("price"), avg: agg.avg("views"), n: agg.count() }));
  return [a, typeof a.views, typeof a.avg, typeof a.n];
});
await show("sum over no rows", () => Post.where({ id: -1 }).aggregate((agg) => ({ views: agg.sum("views") })));
await show("in []", () => Post.where((p) => p.id.in([])).all());
await show("first without orderBy, SQL", async () => (await withSql(async () => Author.where({ name: "Author 3" }).first())).sql);
await show("50 x whereUnique in parallel, statements", async () =>
  (await withSql(() => Promise.all(Array.from({ length: 50 }, (_, i) => Author.whereUnique({ id: i + 1 }).first())))).sql.length);
await show("include, statements", async () => (await withSql(async () => Author.include("posts").all())).sql);
await show("transaction that takes 6 s", () =>
  db.transaction(async (tx) => {
    await tx.orm.public.Author.where({ id: 5 }).updateFirst({ name: "slow" });
    await sleep(6000);
    await tx.orm.public.Author.where({ id: 6 }).updateFirst({ name: "slow" });
    return "committed";
  }));
await db.close();
