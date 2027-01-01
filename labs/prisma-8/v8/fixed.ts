import { show, withSql } from "./count-sql.ts";
import { db } from "./src/db.ts";
import * as route from "./src/fixed-route.ts";

await show("renameAuthor(9999)", () => route.renameAuthor(9999, "x"));
await show("register(duplicate)", () => route.register("author1@example.com", "x"));
await show("nextPage(2)", async () => (await route.nextPage(2)).map((p) => p.id));
await show("getEvent(1)", () => route.getEvent(1));
await show("loadAuthors(50 ids), statements", async () =>
  (await withSql(() => route.loadAuthors(Array.from({ length: 50 }, (_, i) => i + 1)))).sql.length);
await show("loadAuthors order", async () => (await route.loadAuthors([3, 9999, 1])).map((a) => a?.id ?? null));
await show("payAndMark, limit 500 ms, call takes 1500 ms", () =>
  route.payAndMark(1, () => new Promise((r) => setTimeout(r, 1500)), 500));
await show("views after the timeout", async () => (await db.orm.public.Post.where({ id: 1 }).first())?.views);
await db.orm.public.Post.where({ id: 1 }).updateFirst({ reads: 9007199254740993n });
await show("totalReads", () => route.totalReads());
await db.close();
