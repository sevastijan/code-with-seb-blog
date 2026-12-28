/**
 * How max_tokens and the output burndown rate use up a Bedrock tokens-per-minute quota.
 * Rules from "How tokens are counted in Amazon Bedrock"; the workload and the quota are assumptions.
 */

/** @typedef {{input: number, cacheRead: number, output: number, maxTokens: number, burndown: number}} Call */

/** @param {Call} call @returns {number} tokens taken from the quota when the request starts */
export const atStart = ({ input, maxTokens }) => input + maxTokens

/** @param {Call} call @returns {number} tokens that stay taken when the request ends */
export const atEnd = ({ input, output, burndown }) => input + output * burndown

const QUOTA = 1_000_000 // tokens a minute, an assumption: read your own value in Service Quotas
const base = { input: 3000, cacheRead: 0, output: 500, burndown: 10 }

for (const maxTokens of [32_000, 8_000, 1_000]) {
  const call = { ...base, maxTokens }
  console.log(
    `max_tokens ${maxTokens}: ${atStart(call)} at the start, ${atEnd(call)} at the end,`,
    `${Math.floor(QUOTA / atStart(call))} calls can start together,`,
    `${Math.floor(QUOTA / atEnd(call))} a minute can finish`,
  )
}

/** The same call with most of the prompt read from the cache: cached reads are not counted. */
const cached = { ...base, input: 500, cacheRead: 2500, maxTokens: 1_000 }
console.log('2,500 input tokens from the cache:', atEnd(cached), 'at the end,', Math.floor(QUOTA / atEnd(cached)), 'a minute')
