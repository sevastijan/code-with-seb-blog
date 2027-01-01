// A route moved from Prisma 7 by hand. Every function holds a bug, and `tsc --strict` accepts all of them.
import { db } from "./db.ts";

const { Author, Post } = db.orm.public;

/** The 404 branch never runs: updateFirst() returns null instead of throwing P2025. */
export async function renameAuthor(id: number, name: string) {
  try {
    await Author.where({ id }).updateFirst({ name });
    return { status: 200 };
  } catch (error: any) {
    if (error.code === "P2025") return { status: 404 };
    throw error;
  }
}

/** The 409 branch never runs: a unique violation carries sqlState 23505 and no P2002. */
export async function register(email: string, name: string) {
  try {
    return { status: 201, author: await Author.create({ email, name }) };
  } catch (error: any) {
    if (error.code === "P2002") return { status: 409 };
    throw error;
  }
}

/** Skips a row on every page: offset(1) replaces skip: 1, and the cursor row is already left out. */
export async function nextPage(lastId: number) {
  return Post.orderBy((p) => p.id.asc()).cursor({ id: lastId }).offset(1).limit(2).all();
}

/** The API answer changes from "2027-01-15T00:00:00.000Z" to "2027-01-15". */
export async function getEvent(id: number) {
  const post = await Post.where({ id }).first();
  return JSON.stringify({ title: post?.title, eventDay: post?.eventDay });
}

/** One query per id, where Prisma 7 sent one query for all of them. */
export async function loadAuthors(ids: number[]) {
  return Promise.all(ids.map((id) => Author.whereUnique({ id }).first()));
}

/** No time limit: the connection and its locks are held for as long as the callback runs. */
export async function payAndMark(id: number, callPaymentApi: () => Promise<void>) {
  return db.transaction(async (tx) => {
    await tx.orm.public.Post.where({ id }).updateFirst({ views: 0 });
    await callPaymentApi();
  });
}

/** Throws as soon as the total passes Number.MAX_SAFE_INTEGER. Prisma 7 returned a bigint here. */
export async function totalReads() {
  const { total } = await Post.aggregate((agg) => ({ total: agg.sum("reads") }));
  return String(total ?? 0);
}
