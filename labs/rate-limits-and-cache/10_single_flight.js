/** Fifty identical questions at once: a plain cache against one that shares the running call. */
const model = async q => { calls++; await new Promise(f => setTimeout(f, 200)); return `answer to ${q}`; }; let calls = 0;
const plain = (cache => async key => { if (!cache.has(key)) cache.set(key, await model(key)); return cache.get(key); })(new Map());
const shared = ((cache, running) => async key => {
  if (cache.has(key)) return cache.get(key);
  if (!running.has(key)) running.set(key, model(key).then(a => { cache.set(key, a); return a; }).finally(() => running.delete(key)));
  return running.get(key);
})(new Map(), new Map());
for (const [name, ask] of Object.entries({ plain, shared })) { calls = 0; await Promise.all(Array.from({ length: 50 }, () => ask("q"))); console.log(name.padEnd(8), "model calls:", calls); }
