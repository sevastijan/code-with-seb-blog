import { show } from "./count-sql.ts";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const big = 9007199254740993n; // 2^53 + 1
await db.post.update({ where: { id: 1 }, data: { reads: big } });
await show("read", async () => (await db.post.findUnique({ where: { id: 1 } }))!.reads);
await show("sum", async () => (await db.post.aggregate({ where: { id: 1 }, _sum: { reads: true } }))._sum.reads);
await show("max", async () => (await db.post.aggregate({ where: { id: 1 }, _max: { reads: true } }))._max.reads);
await db.$disconnect();
