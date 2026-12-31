import Link from 'next/link';
import type { Article } from '@/lib/articles';
import { ButtonLink } from '../Button';
import { Place } from '../stage/Place';

/** The newest articles on a dark page, beside the chrome mark. */
export function LatestArticles({ articles, total }: { articles: Article[]; total: number }) {
  const [first, ...rest] = articles;
  const note = ({ category, minutes }: Article) => `${category}, ${minutes} min read`;

  return (
    <section className="split" data-dark="1">
      <div className="beside">
        <Place half="s" turn={0.35} />
      </div>
      <div className="list">
        <h2>Latest articles</h2>
        {first && (
          <Link className="lead" href={`/blog/${first.slug}`}>
            <h3>{first.title}</h3>
            <p className="excerpt">{first.excerpt}</p>
            <p className="note">{note(first)}</p>
          </Link>
        )}
        {rest.map((article) => (
          <Link className="row" href={`/blog/${article.slug}`} key={article.slug}>
            <h3>{article.title}</h3>
            <p className="note">{note(article)}</p>
          </Link>
        ))}
        <ButtonLink href="/blog">All {total} articles</ButtonLink>
      </div>
    </section>
  );
}
