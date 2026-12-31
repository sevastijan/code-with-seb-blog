import type { Article } from './articles';
import { isoDay } from './format';
import type { Post } from './mdx';
import { siteName, siteUrl } from './site';

/** The author, as the structured data of every page names him. */
const author = { '@type': 'Person', name: 'Sebastian Sleczka', url: `${siteUrl}/about` };

/** Path of pages that leads to the current one. */
export function breadcrumbSchema(steps: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: steps.map(({ name, path }, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: `${siteUrl}${path}`,
    })),
  };
}

/** An article: what it is about, who wrote it and when. */
export function articleSchema(post: Post, picture: string, wordCount: number) {
  const url = `${siteUrl}/blog/${post.slug}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    image: `${siteUrl}${picture}`,
    datePublished: isoDay(post.date),
    author,
    publisher: author,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    isPartOf: { '@type': 'Blog', name: `${siteName} blog`, url: `${siteUrl}/blog` },
    keywords: post.tags?.join(', '),
    articleSection: post.category,
    wordCount,
  };
}

/** A list of articles on one subject. */
export function collectionSchema(name: string, path: string, articles: Article[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    url: `${siteUrl}${path}`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: articles.length,
      itemListElement: articles.map(({ slug, title }, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: title,
        url: `${siteUrl}/blog/${slug}`,
      })),
    },
  };
}

/** A service that a page offers. */
export function serviceSchema(name: string, description: string, path: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name,
    description,
    url: `${siteUrl}${path}`,
    provider: author,
    areaServed: 'Worldwide',
  };
}
