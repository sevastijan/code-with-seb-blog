export class CircuitOpenError extends Error {
  constructor(retryInMs) { super(`Circuit open, next try in ${retryInMs} ms`); this.retryInMs = retryInMs; }
}

/** Opens when too many recent calls failed, then lets one test call through at a time. */
export class CircuitBreaker {
  #calls = []; #openUntil = 0; #probing = false;

  constructor({ windowMs = 10_000, minCalls = 10, failureRate = 0.5, openMs = 10_000, isFailure = () => true, now = Date.now } = {}) {
    Object.assign(this, { windowMs, minCalls, failureRate, openMs, isFailure, now });
  }

  get state() {
    if (!this.#openUntil) return 'closed';
    return this.now() < this.#openUntil || this.#probing ? 'open' : 'half-open';
  }

  async run(call) {
    const state = this.state;
    if (state === 'open') throw new CircuitOpenError(Math.max(0, this.#openUntil - this.now()));
    if (state === 'half-open') this.#probing = true;
    try {
      const result = await call();
      this.#record(true, state);
      return result;
    } catch (error) {
      this.#record(!this.isFailure(error), state);
      throw error;
    }
  }

  #record(ok, state) {
    const now = this.now();
    if (state === 'half-open') {
      this.#probing = false; this.#calls = [];
      this.#openUntil = ok ? 0 : now + this.openMs;
      return;
    }
    if (this.#openUntil) return;
    this.#calls = this.#calls.filter(c => c.at > now - this.windowMs);
    this.#calls.push({ at: now, ok });
    const failed = this.#calls.filter(c => !c.ok).length;
    if (this.#calls.length >= this.minCalls && failed / this.#calls.length >= this.failureRate) this.#openUntil = now + this.openMs;
  }
}
