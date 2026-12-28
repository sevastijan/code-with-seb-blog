import pg from "pg"; import { readFileSync } from "node:fs";
export const pool = new pg.Pool({ connectionString: process.env.LAB_PG ?? "postgresql://postgres:lab@127.0.0.1:5439/postgres", max: 60 });
export const q = async (text, values) => (await pool.query(text, values)).rows;
export const reset = async () => { await pool.query("drop table if exists jobs, done"); await pool.query(readFileSync(new URL("queue.sql", import.meta.url), "utf8")); await pool.query("create table done (job bigint, worker int, at timestamptz default clock_timestamp())"); };
export const fill = n => q("insert into jobs (kind) select 'mail' from generate_series(1, $1::int)", [n]);
export const sleep = ms => new Promise(r => setTimeout(r, ms));
