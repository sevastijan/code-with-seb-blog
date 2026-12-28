/** Who ends up in two canaries at once, with and without the release name in the hash. */
import { createHash } from 'node:crypto';

/** Map a key to a number from 0 to 99.99. */
const bucket = (key) => createHash('sha256').update(key).digest().readUInt32BE(0) % 10_000 / 100;

/** Decide whether a user belongs to a rollout; a salt gives every release its own order. */
export const inRollout = (userId, release, percent) => bucket(`${release}:${userId}`) < percent;

const users = Array.from({ length: 100_000 }, (_, i) => `user-${i}`);
const share = (list, test) => `${(list.filter(test).length / list.length * 100).toFixed(1)}%`;

const plain = users.filter((user) => bucket(user) < 5);
const salted = users.filter((user) => inRollout(user, 'prompt-v8', 5));
console.log('in the first 5% canary who are also in the second one');
console.log('  hash of the user only   ', share(plain, (user) => bucket(user) < 5));
console.log('  hash with release name  ', share(salted, (user) => inRollout(user, 'model-2026-12', 5)));
console.log('still in the canary after 5% grows to 25%', share(salted, (user) => inRollout(user, 'prompt-v8', 25)));
