import { q } from "./db.js";

/** Takes one job for a limited time. The attempt is counted now, so a job that kills the process is counted too. */
export const take = async (seconds = 30) =>
  (await q(`
    update jobs set attempts = attempts + 1, locked_until = now() + make_interval(secs => $1)
    where id = (
      select id from jobs
      where failed_at is null and run_at <= now() and (locked_until is null or locked_until < now())
        and attempts < max_attempts
      order by run_at, id limit 1
      for update skip locked
    )
    returning *`, [seconds]))[0];

/** The attempt number works as a ticket: if somebody else has taken the job since, nothing is changed. */
export const extend = async (job, seconds = 30) =>
  (await q(`update jobs set locked_until = now() + make_interval(secs => $3)
            where id = $1 and attempts = $2 returning id`, [job.id, job.attempts, seconds])).length > 0;

export const complete = async (job) =>
  (await q('delete from jobs where id = $1 and attempts = $2 returning id', [job.id, job.attempts])).length > 0;

export const fail = (job, error) =>
  q(`update jobs set last_error = $3, locked_until = null,
       run_at = now() + make_interval(secs => least(3600, 2 ^ attempts) * random()),
       failed_at = case when attempts >= max_attempts then now() end
     where id = $1 and attempts = $2`, [job.id, job.attempts, String(error)]);

/** Jobs whose last attempt never came back. */
export const buryLost = () =>
  q(`update jobs set failed_at = now(), last_error = 'worker disappeared'
     where failed_at is null and attempts >= max_attempts and locked_until < now() returning id`);
