const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
});

const RETRYABLE = new Set([408, 429, 500, 502, 503, 504, 529]);
const canRetry = (error) => error.status === undefined || RETRYABLE.has(error.status);

/** Repeats a call that is safe to repeat, within one total time limit. */
export async function retry(call, { attempts = 3, baseMs = 500, capMs = 8000, attemptMs = 5000, totalMs = 15_000, budget } = {}) {
  const deadline = Date.now() + totalMs;
  const total = AbortSignal.timeout(totalMs);
  budget?.onRequest();
  for (let attempt = 0; ; attempt++) {
    try {
      return await call(AbortSignal.any([total, AbortSignal.timeout(attemptMs)]));
    } catch (error) {
      if (attempt + 1 >= attempts || total.aborted || !canRetry(error)) throw error;
      const backoff = Math.random() * Math.min(capMs, baseMs * 2 ** attempt);
      const wait = error.retryAfterMs ?? backoff;
      if (Date.now() + wait >= deadline) throw error;
      if (budget && !budget.take()) throw error;
      await sleep(wait, total);
    }
  }
}

/** Allows one retry for every ten requests, and a few in reserve. */
export class RetryBudget {
  #saved;
  constructor({ requestsPerRetry = 10, maxRetries = 10 } = {}) {
    this.price = requestsPerRetry;
    this.max = requestsPerRetry * maxRetries;
    this.#saved = this.max;
  }
  onRequest() {
    this.#saved = Math.min(this.max, this.#saved + 1);
  }
  take() {
    if (this.#saved < this.price) return false;
    this.#saved -= this.price;
    return true;
  }
}
