import Link from 'next/link';
import type { Article } from '@/lib/articles';
import { ListTabs } from './ListTabs';

/** Articles made of chapters, each with links to all of them. */
export function LongReads({ articles }: { articles: Article[] }) {
  return (
    <section id="all">
      <div className="bar">
        <ListTabs current="/blog/long-reads" />
        <p>{articles.length} articles with chapters, from the first test to a working setup.</p>
      </div>
      <div className="series">
        {articles.map((article) => (
          <section className="serie" key={article.slug}>
            <div>
              <h2>{article.name}</h2>
              <p>{article.minutes} min</p>
            </div>
            <ol>
              {article.chapters.map(({ slug, title }, i) => (
                <li key={slug}>
                  <Link
                    href={i ? `/blog/${article.slug}#${slug}` : `/blog/${article.slug}`}
                    prefetch={false}
                  >
                    {title}
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </section>
  );
}
