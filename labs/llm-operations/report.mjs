/** The weekly report as SQL on two tables, with a few invented rows. Runs on SQLite in memory. */
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(':memory:');
db.exec(`
CREATE TABLE price (model TEXT, valid_from TEXT, input REAL, cached REAL, output REAL); -- USD per million tokens
CREATE TABLE run (id INTEGER PRIMARY KEY, task_id TEXT, release TEXT, started_at TEXT, outcome TEXT, ms INTEGER);
CREATE TABLE model_call (run_id INTEGER, model TEXT, input INTEGER, cached INTEGER, output INTEGER);
INSERT INTO price VALUES ('m', '2026-01-01', 2, 0.2, 10), ('m', '2026-12-15', 1.5, 0.15, 10);
INSERT INTO run VALUES
  (1, 'A', 'r1', '2026-12-10', 'solved',      9000),
  (2, 'B', 'r1', '2026-12-10', 'failed',      4000),
  (3, 'B', 'r1', '2026-12-10', 'solved',     12000),
  (4, 'C', 'r1', '2026-12-11', 'handed_over', 30000),
  (5, 'D', 'r2', '2026-12-20', 'solved',      8000),
  (6, 'E', 'r2', '2026-12-20', 'solved',      7000),
  (7, 'F', 'r2', '2026-12-21', 'handed_over', 21000);
INSERT INTO model_call VALUES
  (1, 'm', 20000, 8000, 900), (2, 'm', 6000, 0, 200), (3, 'm', 31000, 12000, 1100),
  (4, 'm', 90000, 40000, 2500), (5, 'm', 22000, 15000, 800), (6, 'm', 18000, 12000, 700), (7, 'm', 60000, 30000, 1500);
`);

const report = `
WITH call_cost AS (
  SELECT r.id AS run_id,
         ((c.input - c.cached) * p.input + c.cached * p.cached + c.output * p.output) / 1e6 AS usd
  FROM model_call c
  JOIN run r ON r.id = c.run_id
  JOIN price p ON p.model = c.model
   AND p.valid_from = (SELECT MAX(valid_from) FROM price
                       WHERE model = c.model AND valid_from <= r.started_at)
), run_cost AS (
  SELECT run_id, SUM(usd) AS usd FROM call_cost GROUP BY run_id
), task AS (
  SELECT r.task_id, r.release, SUM(rc.usd) AS usd, COUNT(*) AS runs,
         MAX(r.outcome = 'solved') AS solved, MAX(r.outcome = 'handed_over') AS handed_over
  FROM run r LEFT JOIN run_cost rc ON rc.run_id = r.id
  GROUP BY r.task_id, r.release
)
SELECT release, COUNT(*) AS tasks, SUM(solved) AS solved, SUM(handed_over) AS handed_over,
       ROUND(SUM(usd) / SUM(runs), 4) AS usd_per_run,
       ROUND(SUM(usd) / NULLIF(SUM(solved), 0), 4) AS usd_per_solved_task,
       ROUND((SUM(usd) + 4.0 * SUM(handed_over)) / COUNT(*), 4) AS usd_per_task_with_people
FROM task GROUP BY release ORDER BY release;`;
console.table(db.prepare(report).all());
