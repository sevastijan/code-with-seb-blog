'use client';

import { useState } from 'react';
import { formatMonth } from '@/lib/format';
import { Button } from '../Button';
import { ArticleRow, type ListedArticle } from './ArticleRow';
import { ListTabs } from './ListTabs';

const PAGE = 24;
const ALL = 'All';

/** The chosen topic and length outlive the page, so that going back returns to the same place. */
let remembered = { topic: ALL, limit: PAGE };

/** Groups articles, already sorted by date, under their months. */
function byMonth(articles: ListedArticle[]): [month: string, articles: ListedArticle[]][] {
  const months = new Map<string, ListedArticle[]>();
  for (const article of articles) {
    const month = formatMonth(article.date);
    months.set(month, [...(months.get(month) ?? []), article]);
  }
  return [...months];
}

/** Topics with the number of their articles, the largest first. */
function countTopics(articles: ListedArticle[]): [topic: string, count: number][] {
  const counts = new Map<string, number>();
  articles.forEach(({ category }) => counts.set(category, (counts.get(category) ?? 0) + 1));
  return [[ALL, articles.length], ...[...counts].sort((a, b) => b[1] - a[1])];
}

/** All articles by month, with a filter by topic. */
export function ArticleList({ articles }: { articles: ListedArticle[] }) {
  const [view, setView] = useState(remembered);
  const found = articles.filter(({ category }) => view.topic === ALL || category === view.topic);
  // Every article stays in the page, so that search engines find links to the older ones too.
  const shown = new Set(found.slice(0, view.limit));
  const left = found.length - view.limit;

  /** Changes the view and remembers it. */
  const show = (next: typeof view) => {
    remembered = next;
    setView(next);
  };

  return (
    <section id="all">
      <div className="bar">
        <ListTabs current="/blog" />
        <div className="topics" role="group" aria-label="Topic">
          {countTopics(articles).map(([topic, count]) => (
            <button
              type="button"
              key={topic}
              aria-pressed={topic === view.topic}
              onClick={() => show({ topic, limit: PAGE })}
            >
              {topic}
              <span>{count}</span>
            </button>
          ))}
        </div>
      </div>

      {byMonth(found).map(([month, list]) => (
        <section className="month" key={month} hidden={!shown.has(list[0])}>
          <h2>{month}</h2>
          {list.map((article) => (
            <ArticleRow key={article.slug} article={article} hidden={!shown.has(article)} />
          ))}
        </section>
      ))}

      {left > 0 && (
        <Button className="more" onClick={() => show({ ...view, limit: view.limit + PAGE })}>
          Show {Math.min(PAGE, left)} more
        </Button>
      )}
    </section>
  );
}
