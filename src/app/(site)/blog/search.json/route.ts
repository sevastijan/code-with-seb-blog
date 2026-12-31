import { articlePath, getArticles } from '@/lib/articles';
import type { SearchEntry } from '@/lib/search';

export const dynamic = 'force-static';

/** Search index: every article and chapter, in the order of the list. */
export function GET() {
  const entries: SearchEntry[] = getArticles().flatMap((article) =>
    article.chapters.map((chapter) => ({
      href: articlePath(chapter.slug),
      title: chapter.title,
      excerpt: chapter.excerpt,
      topic: article.name ?? article.category,
      minutes: chapter.minutes,
    })),
  );
  return Response.json(entries);
}
