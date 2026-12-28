/** One Lua script per algorithm. Each returns 1 (allowed) or 0. */
export const FIXED = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[2]) end
return n <= tonumber(ARGV[1]) and 1 or 0`;

export const SLIDING_LOG = `
local t = redis.call('TIME'); local now = t[1] * 1000 + t[2] / 1000
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - ARGV[2])
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[1]) then return 0 end
redis.call('ZADD', KEYS[1], now, t[1] .. t[2] .. ARGV[3])
redis.call('PEXPIRE', KEYS[1], ARGV[2])
return 1`;

export const TOKEN_BUCKET = `
local capacity, rate = tonumber(ARGV[1]), tonumber(ARGV[2])
local cost, force = tonumber(ARGV[3]), ARGV[4] == 'force'

local time = redis.call('TIME')
local now = time[1] + time[2] / 1000000

local saved = redis.call('HMGET', KEYS[1], 'tokens', 'at')
local tokens = tonumber(saved[1]) or capacity
local at = tonumber(saved[2]) or now
tokens = math.min(capacity, tokens + math.max(0, now - at) * rate)

local allowed = force or tokens >= cost
if allowed then tokens = math.min(capacity, tokens - cost) end

redis.call('HSET', KEYS[1], 'tokens', tokens, 'at', now)
redis.call('PEXPIRE', KEYS[1], math.ceil((capacity - tokens) / rate * 1000) + 1000)
local wait = allowed and 0 or math.ceil((cost - tokens) / rate * 1000)
return {allowed and 1 or 0, math.floor(tokens), wait}`;

/** The same bucket, but the time comes from the application server. */
export const CLIENT_CLOCK = TOKEN_BUCKET.replace("local time = redis.call('TIME')\nlocal now = time[1] + time[2] / 1000000", "local now = tonumber(ARGV[5])");
