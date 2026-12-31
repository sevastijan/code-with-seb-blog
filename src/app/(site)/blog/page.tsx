import type { Metadata } from 'next';
import { ArticleList } from '@/components/site/blog/ArticleList';
import { Cover } from '@/components/site/blog/Cover';
import { SiteHeader } from '@/components/site/SiteHeader';
import { getArticles } from '@/lib/articles';

const title = 'Blog: AI, Development & Technical Leadership';

export const metadata: Metadata = {
  title,
  description:
    'Practical insights on AI automation, web development, and technical leadership. Code examples, architecture patterns, and lessons from real projects.',
  alternates: { canonical: 'https://www.codewithseb.com/blog' },
  openGraph: {
    images: ['/og'],
    title,
    description:
      'Practical insights on AI automation, web development, and technical leadership from real projects.',
  },
};

/** Index of the blog: the newest article and all the others by month. */
export default function BlogPage() {
  const articles = getArticles();
  const listed = articles.map(({ slug, title, excerpt, date, category, minutes }) => ({
    slug,
    title,
    excerpt,
    date,
    category,
    minutes,
  }));

  return (
    <>
      <SiteHeader search />
      <main id="main" tabIndex={-1}>
        <h1 className="visually-hidden">codewithseb blog</h1>
        <Cover article={articles[0]} />
        <ArticleList articles={listed} />
      </main>
    </>
  );
}
