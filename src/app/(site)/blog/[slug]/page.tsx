import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArticleEnd } from '@/components/site/blog/ArticleEnd';
import { ArticleView } from '@/components/site/blog/ArticleView';
import { StructuredData } from '@/components/site/StructuredData';
import { renderChapters } from '@/lib/article-html';
import { findLab, getArticleOf, getArticles, getNextArticle } from '@/lib/articles';
import { isoDay } from '@/lib/format';
import { getPostBySlug, type Post } from '@/lib/mdx';
import { pageMetadata } from '@/lib/metadata';
import { articleSchema, breadcrumbSchema } from '@/lib/schema';
import { siteUrl } from '@/lib/site';
import { getTechnologiesOf } from '@/lib/technologies';

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

/** Every post keeps its own address, also when it is a chapter of a longer article. */
export function generateStaticParams() {
  return getArticles().flatMap(({ chapters }) => chapters.map(({ slug }) => ({ slug })));
}

/** Address of the picture that social networks show for a post. */
function pictureOf({ title, category, date, readTime }: Post): string {
  return `/og?${new URLSearchParams({ title, category, date, readTime })}`;
}

/** Title, description and sharing picture of a post. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = decodeURIComponent((await params).slug);
  const post = getPostBySlug(slug);

  if (!post) {
    return { title: 'Post Not Found' };
  }

  const { title, excerpt: description } = post;
  const path = `/blog/${slug}`;
  const base = pageMetadata({ title, description, path, bare: true });
  const images = [{ url: pictureOf(post), width: 1200, height: 630, alt: title }];

  return {
    ...base,
    openGraph: {
      ...base.openGraph,
      type: 'article',
      publishedTime: isoDay(post.date),
      authors: [`${siteUrl}/about`],
      tags: post.tags,
      images,
    },
    twitter: { ...base.twitter, images },
  };
}

/** An article with all its chapters. The address of a later chapter shows that chapter and leads to the whole. */
export default async function BlogPostPage({ params }: Props) {
  const slug = decodeURIComponent((await params).slug);
  const post = getPostBySlug(slug);
  const article = getArticleOf(slug);
  if (!post || !article) notFound();

  const isWhole = article.slug === slug;
  const chapters = renderChapters(
    isWhole ? article.chapters : article.chapters.filter((chapter) => chapter.slug === slug),
  );
  const wordCount = chapters.reduce(
    (sum, { html }) => sum + html.replace(/<[^>]+>/g, ' ').split(/\s+/).length,
    0,
  );

  return (
    <>
      <StructuredData
        data={[
          articleSchema(post, pictureOf(post), wordCount),
          breadcrumbSchema([
            { name: 'Blog', path: '/blog' },
            { name: post.title, path: `/blog/${slug}` },
          ]),
        ]}
      />
      <main id="main" tabIndex={-1}>
        <ArticleView
          chapters={chapters}
          partOf={isWhole ? undefined : article}
          lab={findLab(slug)}
        />
        <ArticleEnd next={getNextArticle(article)} technologies={getTechnologiesOf(article)} />
      </main>
    </>
  );
}
