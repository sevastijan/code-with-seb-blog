// Run with APP_URL of a role that has rights on the schema "public" only.
import { show } from "./count-sql.ts";
import { db } from "./src/db.ts";

await show("first query", async () => (await db.orm.public.Author.where({ id: 1 }).first())?.email);
await db.close();
