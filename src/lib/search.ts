/** One article or chapter in the search index. */
export interface SearchEntry {
  href: string;
  title: string;
  excerpt: string;
  topic: string;
  minutes: number;
}

/**
 * Finds articles that hold every word of a query, those with the words in the title first.
 * When none does, returns the ones with the most of the words and `exact` set to false.
 */
export function rankArticles(
  entries: SearchEntry[],
  query: string,
): { found: SearchEntry[]; exact: boolean } {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return { found: entries, exact: true };

  const countIn = (text: string) =>
    words.filter((word) => text.toLowerCase().includes(word)).length;
  const ranked = entries
    .map((entry) => ({
      entry,
      hits: countIn(`${entry.title} ${entry.excerpt} ${entry.topic}`),
      inTitle: countIn(entry.title),
    }))
    .filter(({ hits }) => hits > 0)
    .sort((a, b) => b.hits - a.hits || b.inTitle - a.inTitle);
  const complete = ranked.filter(({ hits }) => hits === words.length);

  return {
    found: (complete.length ? complete : ranked).map(({ entry }) => entry),
    exact: complete.length > 0,
  };
}
