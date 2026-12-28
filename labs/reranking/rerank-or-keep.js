/**
 * Sorts search results with a reranker, or returns them unchanged if it is slow or broken.
 * `score(question, texts, signal)` returns one number for each text.
 */
export async function rerankOrKeep(question, results, { score, candidates = 20, keep = 5, limitMs = 400, onSkip = () => {} }) {
  const first = results.slice(0, candidates);
  if (first.length < 2) return first.slice(0, keep);
  const signal = AbortSignal.timeout(limitMs);
  const tooLate = new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  try {
    const work = (async () => score(question, first.map((r) => r.text), signal))();
    const scores = await Promise.race([work, tooLate]);
    if (scores.length !== first.length || !scores.every(Number.isFinite)) throw new Error('Unexpected scores');
    return first
      .map((result, i) => ({ result, score: scores[i] }))
      .sort((a, b) => b.score - a.score)
      .slice(0, keep)
      .map(({ result }) => result);
  } catch (error) {
    onSkip(error);
    return first.slice(0, keep);
  }
}
