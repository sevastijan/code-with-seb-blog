import { show, withSql } from "./count-sql.ts";
import { db } from "./src/db.ts";
import * as route from "./src/ported-route.ts";

await show("renameAuthor(9999)", () => route.renameAuthor(9999, "x"));
await show("register(duplicate)", () => route.register("author1@example.com", "x"));
await show("nextPage(2)", async () => (await route.nextPage(2)).map((p) => p.id));
await show("getEvent(1)", () => route.getEvent(1));
await show("loadAuthors(50 ids), statements", async () =>
  (await withSql(() => route.loadAuthors(Array.from({ length: 50 }, (_, i) => i + 1)))).sql.length);
await show("one query with in(), statements", async () =>
  (await withSql(async () => db.orm.public.Author.where((a) => a.id.in([1, 2, 3])).all())).sql.length);
await show("payAndMark, call takes 6 s", async () => {
  await route.payAndMark(1, () => new Promise((r) => setTimeout(r, 6000)));
  return "committed";
});
await show("where undefined", () => db.orm.public.Post.where({ id: undefined as unknown as number }).all());
await show("delete without filter", () => db.orm.public.Post.where({}).deleteAll());
await db.orm.public.Post.where({ id: 1 }).updateFirst({ reads: 9007199254740993n });
await show("totalReads", () => route.totalReads());
await db.close();
