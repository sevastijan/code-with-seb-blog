import pg from "pg";

/** Every SQL statement that went through the pg driver since the last reset. */
export const statements: string[] = [];

const original = pg.Client.prototype.query;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(pg.Client.prototype as any).query = function (...args: any[]) {
  statements.push(typeof args[0] === "string" ? args[0] : (args[0]?.text ?? String(args[0]?.constructor?.name)));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (original as any).apply(this, args);
};

/** Runs a task and returns its result together with the SQL it sent. */
export async function withSql<T>(task: () => Promise<T>) {
  statements.length = 0;
  const result = await task();
  return { result, sql: [...statements] };
}

/** Prints the outcome of a task, or the class, code and message of its error. */
export async function show(name: string, task: () => Promise<unknown>) {
  const json = (v: unknown) =>
    JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? `${x}n` : x));
  try {
    console.log(`${name} ->`, json(await task()) ?? "undefined");
  } catch (error) {
    const e = error as Error & { code?: string; sqlState?: string };
    console.log(`${name} -> THROWS ${e.constructor.name} code=${e.code} sqlState=${e.sqlState}: ${e.message.trim().split("\n").pop()}`);
  }
}
