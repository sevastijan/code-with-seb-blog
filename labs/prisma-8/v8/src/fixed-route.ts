// The same functions as in ported-route.ts, with the Prisma 7 behaviour back.
import { db } from "./db.ts";

const { Author, Post } = db.orm.public;

/** True when PostgreSQL refused a write because of a unique constraint. */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Error && "sqlState" in error && error.sqlState === "23505";
}

/** Checks the returned row, because a missing row is null and no error. */
export async function renameAuthor(id: number, name: string) {
  const author = await Author.where({ id }).updateFirst({ name });
  return author ? { status: 200 } : { status: 404 };
}

/** Reads the SQL state instead of P2002. */
export async function register(email: string, name: string) {
  try {
    return { status: 201, author: await Author.create({ email, name }) };
  } catch (error) {
    if (isUniqueViolation(error)) return { status: 409 };
    throw error;
  }
}

/** The cursor row is left out by cursor() itself. */
export async function nextPage(lastId: number) {
  return Post.orderBy((p) => p.id.asc()).cursor({ id: lastId }).limit(2).all();
}

/** Keeps the old response format for existing API clients. */
export async function getEvent(id: number) {
  const post = await Post.where({ id }).first();
  return JSON.stringify({
    title: post?.title,
    eventDay: post ? new Date(post.eventDay).toISOString() : undefined,
  });
}

/** One query for all ids, returned in the order of the input, as a DataLoader needs it. */
export async function loadAuthors(ids: number[]) {
  const rows = await Author.where((a) => a.id.in(ids)).all();
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.map((id) => byId.get(id) ?? null);
}

/** Sets the time limit that Prisma 7 had by default. */
export async function payAndMark(id: number, callPaymentApi: () => Promise<void>, timeout = 5000) {
  return db.transaction(
    async (tx) => {
      await tx.orm.public.Post.where({ id }).updateFirst({ views: 0 });
      await callPaymentApi();
    },
    { timeout },
  );
}

/** sumBigInt() returns a bigint, as _sum on a BigInt field did in Prisma 7. */
export async function totalReads() {
  const { total } = await Post.aggregate((agg) => ({ total: agg.sumBigInt("reads") }));
  return String(total ?? 0n);
}
