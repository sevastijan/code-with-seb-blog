import Image from 'next/image';
import Link from 'next/link';
import type { Article } from '@/lib/articles';
import { formatDay } from '@/lib/format';
import { ButtonLink } from '../Button';

/** The newest article as the opening screen of the blog. */
export function Cover({ article }: { article: Article }) {
  const href = `/blog/${article.slug}`;
  return (
    <section className="cover on-dark">
      <Image
        className="chrome"
        src="/brand/chrome-mark.webp"
        width={648}
        height={1100}
        alt=""
        priority
      />
      <div>
        <p className="fresh">Latest, {formatDay(article.date)}</p>
        <h2>
          <Link href={href}>{article.title}</Link>
        </h2>
        <p className="lead">{article.excerpt}</p>
        <div className="go">
          <ButtonLink href={href}>Read article</ButtonLink>
          <span>{article.minutes} min read</span>
        </div>
      </div>
    </section>
  );
}
