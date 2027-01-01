import { show } from "./count-sql.ts";
import { db } from "./src/db.ts";

const one = db.orm.public.Post.where({ id: 1 });
const big = 9007199254740993n; // 2^53 + 1
await one.updateFirst({ reads: big });
await show("read", async () => (await one.first())!.reads);
await show("sum", async () => (await one.aggregate((a) => ({ v: a.sum("reads") }))).v);
await show("max", async () => (await one.aggregate((a) => ({ v: a.max("reads") }))).v);
await db.close();
