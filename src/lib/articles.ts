import { getAllPosts, getPostBySlug, type PostMeta } from './mdx';
import { getSeries } from './series';

/** One post as a chapter of an article. */
export interface Chapter {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  minutes: number;
}

/** What a reader sees as one article: a single post, or a whole series with its posts as chapters. */
export interface Article extends Chapter {
  category: string;
  /** Short name of the subject. Only articles with chapters have one. */
  name?: string;
  chapters: Chapter[];
  /** Tags of all its posts, in lower case. */
  tags: string[];
}

const LAB_LINK = /https:\/\/github\.com\/sevastijan\/code-with-seb-blog\/tree\/[^\s)"']+/;

/** Wraps a getter so that a build reads the content once. In development every call reads it again. */
export function once<T>(read: () => T): () => T {
  let value: T | undefined;
  return () => (process.env.NODE_ENV === 'production' ? (value ??= read()) : read());
}

/** Keeps what a chapter needs from the metadata of its post. */
function toChapter({ slug, title, excerpt, date, readTime }: PostMeta): Chapter {
  return { slug, title, excerpt, date, minutes: parseInt(readTime, 10) };
}

/** All articles, newest first. A series stands where its first post would. */
export const getArticles = once((): Article[] => {
  const posts = getAllPosts();
  const bySlug = new Map(posts.map((post) => [post.slug, post]));
  const seriesByFirst = new Map<string, { name: string; posts: PostMeta[] }>();
  const laterChapters = new Set<string>();

  for (const { name, slugs } of getSeries()) {
    const known = slugs.flatMap((slug) => bySlug.get(slug) ?? []);
    if (known.length < 2) continue;
    seriesByFirst.set(known[0].slug, { name, posts: known });
    known.slice(1).forEach((post) => laterChapters.add(post.slug));
  }

  return posts
    .filter((post) => !laterChapters.has(post.slug))
    .map((post) => {
      const series = seriesByFirst.get(post.slug);
      const parts = series?.posts ?? [post];
      const chapters = parts.map(toChapter);
      const tags = [...new Set(parts.flatMap((part) => part.tags ?? []))].map((tag) =>
        tag.toLowerCase(),
      );
      const minutes = chapters.reduce((sum, chapter) => sum + chapter.minutes, 0);
      return {
        ...toChapter(post),
        minutes,
        category: post.category,
        name: series?.name,
        chapters,
        tags,
      };
    });
});

const getArticlesByChapter = once(
  () =>
    new Map(
      getArticles().flatMap((article) =>
        article.chapters.map((chapter) => [chapter.slug, article] as const),
      ),
    ),
);

/** The article that holds a post, or undefined when no published article does. */
export function getArticleOf(slug: string): Article | undefined {
  return getArticlesByChapter().get(slug);
}

/** Address of a post inside its article: the article itself, or the place where its chapter starts. */
export function articlePath(slug: string): string {
  const article = getArticleOf(slug);
  return !article || article.slug === slug ? `/blog/${slug}` : `/blog/${article.slug}#${slug}`;
}

/** Address of the runnable code that a post links to, or null when it has none. */
export function findLab(slug: string): string | null {
  return getPostBySlug(slug)?.content.match(LAB_LINK)?.[0] ?? null;
}

/** Number of articles that link to code a reader can run. */
export const countArticlesWithCode = once(
  () =>
    getArticles().filter((article) => article.chapters.some((chapter) => findLab(chapter.slug)))
      .length,
);

/** The newest other article on the same topic, or the newest one at all. */
export function getNextArticle(article: Article): Article | undefined {
  const others = getArticles().filter((other) => other.slug !== article.slug);
  return others.find((other) => other.category === article.category) ?? others[0];
}
