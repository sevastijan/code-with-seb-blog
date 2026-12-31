import { technologies, type Technology } from '@/content/technologies';
import { getArticles, once, type Article } from './articles';

/** Fewer articles than this do not make a list, so the technology links straight to its article. */
const MIN_LISTED = 2;

/** A technology with its articles and the address that shows them. */
export interface CoveredTechnology extends Technology {
  articles: Article[];
  href: string;
}

/** Technologies with at least one article, in the order of the content file. */
export const getTechnologies = once((): CoveredTechnology[] =>
  technologies.flatMap((technology) => {
    const articles = getArticles().filter(({ tags }) =>
      technology.tags.some((tag) => tags.includes(tag)),
    );
    if (!articles.length) return [];
    const isListed = articles.length >= MIN_LISTED;
    const href = isListed ? `/blog/tech/${technology.slug}` : `/blog/${articles[0].slug}`;
    return [{ ...technology, articles, href }];
  }),
);

/** Technologies that have a page with a list of articles. */
export const getListedTechnologies = once(() =>
  getTechnologies().filter(({ articles }) => articles.length >= MIN_LISTED),
);

/** Finds a technology by the name used in the lists of tools. */
export function findTechnology(name: string): CoveredTechnology | undefined {
  return getTechnologies().find((technology) => technology.name === name);
}

/** Listed technologies of one article. */
export function getTechnologiesOf(article: Article): CoveredTechnology[] {
  return getListedTechnologies().filter(({ articles }) =>
    articles.some(({ slug }) => slug === article.slug),
  );
}
