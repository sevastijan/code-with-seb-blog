import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArticleRow } from '@/components/site/blog/ArticleRow';
import { TechnologyLinks } from '@/components/site/blog/TechnologyLinks';
import { SiteHeader } from '@/components/site/SiteHeader';
import { StructuredData } from '@/components/site/StructuredData';
import { pageMetadata } from '@/lib/metadata';
import { breadcrumbSchema, collectionSchema } from '@/lib/schema';
import { getListedTechnologies } from '@/lib/technologies';

interface Props {
  params: { slug: string };
}

export const dynamicParams = false;

/** One page for each technology with enough articles. */
export function generateStaticParams() {
  return getListedTechnologies().map(({ slug }) => ({ slug }));
}

/** Finds the technology of an address. */
const findBySlug = (slug: string) =>
  getListedTechnologies().find((technology) => technology.slug === slug);

/** Title and description made from the articles themselves, so that no two pages share them. */
export function generateMetadata({ params }: Props): Metadata {
  const technology = findBySlug(params.slug);
  if (!technology) return {};

  const { name, articles, href } = technology;
  return pageMetadata({
    title: `${name} articles`,
    description: `${articles.length} articles on ${name}, with code and tests. Newest: ${articles[0].title}.`,
    path: href,
    picture: name,
  });
}

/** All articles on one technology, newest first. */
export default function TechnologyPage({ params }: Props) {
  const technology = findBySlug(params.slug);
  if (!technology) notFound();

  const { name, articles, href } = technology;
  const others = getListedTechnologies().filter(({ slug }) => slug !== technology.slug);

  return (
    <>
      <StructuredData
        data={[
          collectionSchema(`${name} articles`, href, articles),
          breadcrumbSchema([
            { name: 'Blog', path: '/blog' },
            { name, path: href },
          ]),
        ]}
      />
      <SiteHeader search />
      <main id="main" tabIndex={-1}>
        <header className="top">
          <h1>{name}</h1>
          <p className="lead">{articles.length} articles, newest first.</p>
        </header>
        <section className="list">
          <h2 className="visually-hidden">Articles</h2>
          {articles.map((article) => (
            <ArticleRow key={article.slug} article={article} />
          ))}
        </section>
        <TechnologyLinks title="Other technologies" technologies={others} />
      </main>
    </>
  );
}
