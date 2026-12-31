import Link from 'next/link';
import type { Article } from '@/lib/articles';

/** What a list shows about an article. */
export type ListedArticle = Pick<
  Article,
  'slug' | 'title' | 'excerpt' | 'date' | 'category' | 'minutes'
>;

interface ArticleRowProps {
  article: ListedArticle;
  /** Keeps the row in the page for search engines, but out of sight. */
  hidden?: boolean;
}

/** One article in a list: title, summary, topic and length. */
export function ArticleRow({ article, hidden }: ArticleRowProps) {
  const { slug, title, excerpt, category, minutes } = article;
  return (
    <article className="row" hidden={hidden}>
      <h3>
        <Link href={`/blog/${slug}`} prefetch={false}>
          {title}
        </Link>
      </h3>
      <div>
        <p>{excerpt}</p>
        <p className="note">
          {category}, {minutes} min
        </p>
      </div>
    </article>
  );
}
