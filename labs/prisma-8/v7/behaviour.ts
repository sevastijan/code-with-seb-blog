import { withSql, show } from "./count-sql.ts";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

await show("update, no such row", () => db.author.update({ where: { id: 9999 }, data: { name: "x" } }));
await show("delete, no such row", () => db.author.delete({ where: { id: 9999 } }));
await show("unique violation", () => db.author.create({ data: { email: "author1@example.com", name: "x" } }));
await show("foreign key violation", () => db.post.create({ data: { title: "x", eventDay: new Date(), authorId: 9999 } }));
for (const q of ["50%", "user_id"])
  await show(`contains ${q}`, async () => (await db.post.findMany({ where: { title: { contains: q } }, orderBy: { id: "asc" } })).map((p) => p.title));
await show("cursor 3, take 2, no skip", async () => (await db.post.findMany({ orderBy: { id: "asc" }, cursor: { id: 3 }, take: 2 })).map((p) => p.id));
await show("count", () => db.author.findFirst({ where: { id: 2 }, include: { _count: { select: { posts: true } } } }));
await show("row as JSON", () => db.post.findFirst({ where: { id: 1 } }));
await show("runtime types", async () => {
  const p = (await db.post.findFirst({ where: { id: 1 } }))!;
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, (v as object)?.constructor?.name]));
});
await show("aggregate", async () => {
  const a = await db.post.aggregate({ _sum: { views: true, reads: true, price: true }, _avg: { views: true }, _count: true });
  return [a, typeof a._sum.views, typeof a._avg.views, typeof a._count];
});
await show("sum over no rows", async () => (await db.post.aggregate({ where: { id: -1 }, _sum: { views: true } }))._sum);
await show("in []", () => db.post.findMany({ where: { id: { in: [] } } }));
await show("first without orderBy, SQL", async () => (await withSql(() => db.author.findFirst({ where: { name: "Author 3" } }))).sql);
await show("50 x findUnique in parallel, statements", async () =>
  (await withSql(() => Promise.all(Array.from({ length: 50 }, (_, i) => db.author.findUnique({ where: { id: i + 1 } }))))).sql.length);
await show("include, statements", async () => (await withSql(() => db.author.findMany({ include: { posts: true } }))).sql);
await show("transaction that takes 6 s", () =>
  db.$transaction(async (tx) => {
    await tx.author.update({ where: { id: 5 }, data: { name: "slow" } });
    await sleep(6000);
    await tx.author.update({ where: { id: 6 }, data: { name: "slow" } });
    return "committed";
  }));
await db.$disconnect();
