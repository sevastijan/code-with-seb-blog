import { show } from "./count-sql.ts";
import { db } from "./src/db.ts";

await show("difference to now in minutes", async () => {
  const a = await db.orm.public.Author.create({ email: `tz${Date.now()}@example.com`, name: "tz" });
  return Math.round((a.createdAt.getTime() - Date.now()) / 60000);
});
await db.close();
