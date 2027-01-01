// The time limit set once for the whole client.
import { show } from "./count-sql.ts";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "./src/prisma/contract.d.ts";
import contractJson from "./src/prisma/contract.json" with { type: "json" };

const db = postgres({
  contract: contractFromJson<Contract>(contractJson),
  url: process.env["DATABASE_URL"]!,
  transactionOptions: { timeout: 5000 },
});

await show("transaction that takes 6 s, client limit 5 s", () =>
  db.transaction(async (tx) => {
    await tx.orm.public.Post.where({ id: 2 }).updateFirst({ views: 0 });
    await new Promise((r) => setTimeout(r, 6000));
    return "committed";
  }));
await show("views after the timeout", async () => (await db.orm.public.Post.where({ id: 2 }).first())?.views);
await db.close();
