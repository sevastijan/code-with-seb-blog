import Image from 'next/image';
import Link from 'next/link';
import type { Article } from '@/lib/articles';
import type { RenderedChapter } from '@/lib/article-html';
import { formatDay } from '@/lib/format';
import { ButtonLink } from '../Button';
import { SiteHeader } from '../SiteHeader';
import { ChapterText } from './ChapterText';
import { FoldedContents, SideContents } from './Contents';
import { ReadingProvider } from './ReadingProvider';

interface ArticleViewProps {
  /** Chapters on this page: all of an article, or the one whose own address was opened. */
  chapters: RenderedChapter[];
  /** The whole article, when this page shows only one of its chapters. */
  partOf?: Article;
  lab: string | null;
}

/** Header, title, contents and text of an article. */
export function ArticleView({ chapters, partOf, lab }: ArticleViewProps) {
  const [first] = chapters;
  const minutes = chapters.reduce((sum, chapter) => sum + chapter.minutes, 0);
  const outline = chapters.map(({ slug, title, headings }) => ({ slug, title, headings }));
  const hasContents = chapters.length > 1 || first.headings.length > 0;

  return (
    <ReadingProvider chapters={outline} minutes={minutes}>
      <SiteHeader search />
      <article>
        <header className="top">
          <h1 id="title">{first.title}</h1>
          <p className="lead">{first.excerpt}</p>
          <div className="facts">
            <Image src="/brand/seb.jpg" width={48} height={48} alt="" />
            <p>
              Seb, {formatDay(first.date)}
              <br />
              {minutes} min read{chapters.length > 1 && `, ${chapters.length} chapters`}
            </p>
            {lab && (
              <ButtonLink href={lab} kind="secondary" size="s">
                Code and data
              </ButtonLink>
            )}
          </div>
          {partOf && (
            <p className="part-of">
              This is one chapter of a longer article.{' '}
              <Link href={`/blog/${partOf.slug}#${first.slug}`}>
                Read the whole article, {partOf.minutes} min
              </Link>
            </p>
          )}
        </header>
        <div className="read" id="text">
          {hasContents && <SideContents />}
          <div className="body">
            {hasContents && <FoldedContents />}
            {chapters.map((chapter, i) => (
              <section className="part" id={chapter.slug} key={chapter.slug}>
                {i > 0 && (
                  <header>
                    <h2>{chapter.title}</h2>
                  </header>
                )}
                <ChapterText html={chapter.html} />
              </section>
            ))}
          </div>
        </div>
      </article>
    </ReadingProvider>
  );
}
