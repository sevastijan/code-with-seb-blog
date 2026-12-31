import type { Metadata } from 'next';
import { Cover } from '@/components/site/blog/Cover';
import { LongReads } from '@/components/site/blog/LongReads';
import { SiteHeader } from '@/components/site/SiteHeader';
import { getArticles } from '@/lib/articles';

const title = 'Long reads with chapters';
const description =
  'Long articles that cover one subject from start to finish, with chapters, tests and code you can run yourself.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: 'https://www.codewithseb.com/blog/long-reads' },
  openGraph: { images: ['/og'], title, description },
};

/** The long articles with links to their chapters. */
export default function LongReadsPage() {
  const articles = getArticles();

  return (
    <>
      <SiteHeader search />
      <main id="main" tabIndex={-1}>
        <h1 className="visually-hidden">Long reads on the codewithseb blog</h1>
        <Cover article={articles[0]} />
        <LongReads articles={articles.filter(({ chapters }) => chapters.length > 1)} />
      </main>
    </>
  );
}
