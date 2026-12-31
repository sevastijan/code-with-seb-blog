import type { MetadataRoute } from 'next';
import { servicePages } from '@/content/service-pages';
import { getArticles } from '@/lib/articles';
import { isoDay } from '@/lib/format';
import { siteUrl } from '@/lib/site';
import { getListedTechnologies } from '@/lib/technologies';

const PAGES = ['/', '/about', '/work', '/contact', '/services'];

/** Every public address. Dates come from the posts, and pages without a known date have none. */
export default function sitemap(): MetadataRoute.Sitemap {
  const articles = getArticles();
  const newest = isoDay(articles[0].date);
  const services = Object.keys(servicePages).map((slug) => `/services/${slug}`);

  return [
    ...[...PAGES, ...services].map((path) => ({ url: `${siteUrl}${path}` })),
    ...['/blog', '/blog/long-reads'].map((path) => ({
      url: `${siteUrl}${path}`,
      lastModified: newest,
    })),
    ...getListedTechnologies().map((technology) => ({
      url: `${siteUrl}${technology.href}`,
      lastModified: isoDay(technology.articles[0].date),
    })),
    ...articles.flatMap(({ chapters }) =>
      chapters.map(({ slug, date }) => ({
        url: `${siteUrl}/blog/${encodeURIComponent(slug)}`,
        lastModified: isoDay(date),
      })),
    ),
  ];
}
