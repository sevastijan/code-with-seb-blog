import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArticleEnd } from '@/components/site/blog/ArticleEnd';
import { ArticleView } from '@/components/site/blog/ArticleView';
import { renderChapters } from '@/lib/article-html';
import { findLab, getArticleOf, getArticles, getNextArticle } from '@/lib/articles';
import { getPostBySlug, type Post } from '@/lib/mdx';
import { siteUrl } from '@/lib/site';

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

/** Every post keeps its own address, also when it is a chapter of a longer article. */
export function generateStaticParams() {
  return getArticles().flatMap(({ chapters }) => chapters.map(({ slug }) => ({ slug })));
}

/** Title, description and sharing picture of a post. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = decodeURIComponent((await params).slug);
  const post = getPostBySlug(slug);

  if (!post) {
    return { title: 'Post Not Found' };
  }

  const url = `${siteUrl}/blog/${slug}`;

  return {
    title: post.title,
    description: post.excerpt,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: post.title,
      description: post.excerpt,
      type: 'article',
      url,
      publishedTime: post.date,
      authors: [post.author || 'Sebastian Sleczka'],
      tags: post.tags,
      siteName: 'Code With Seb',
      images: [
        {
          url: `/og?title=${encodeURIComponent(post.title)}&category=${encodeURIComponent(post.category || '')}&date=${encodeURIComponent(post.date || '')}&readTime=${encodeURIComponent(post.readTime || '')}`,
          width: 1200,
          height: 630,
          alt: post.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: post.excerpt,
      images: [
        `/og?title=${encodeURIComponent(post.title)}&category=${encodeURIComponent(post.category || '')}&date=${encodeURIComponent(post.date || '')}&readTime=${encodeURIComponent(post.readTime || '')}`,
      ],
    },
  };
}

/** Describes the article for search engines. */
function articleSchema(post: Post, wordCount: number) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt,
    datePublished: post.date,
    author: {
      '@type': 'Person',
      name: post.author || 'Sebastian Sleczka',
      url: siteUrl,
    },
    publisher: {
      '@type': 'Person',
      name: 'Sebastian Sleczka',
      url: siteUrl,
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${siteUrl}/blog/${post.slug}`,
    },
    keywords: post.tags?.join(', '),
    articleSection: post.category,
    wordCount,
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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema(post, wordCount)) }}
      />
      <main id="main" tabIndex={-1}>
        <ArticleView
          chapters={chapters}
          partOf={isWhole ? undefined : article}
          lab={findLab(slug)}
        />
        <ArticleEnd next={getNextArticle(article)} />
      </main>
    </>
  );
}
