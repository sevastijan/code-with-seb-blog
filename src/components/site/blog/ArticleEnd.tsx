import Link from 'next/link';
import type { Article } from '@/lib/articles';
import { ButtonLink } from '../Button';

/** End of an article: what to read next and an offer to work together. */
export function ArticleEnd({ next }: { next?: Article }) {
  return (
    <>
      {next && (
        <Link className="onward on-dark" href={`/blog/${next.slug}`}>
          <span>Read next, {next.minutes} min</span>
          <strong>{next.title}</strong>
        </Link>
      )}
      <section className="hire">
        <p>I build production software and the AI that runs inside it.</p>
        <ButtonLink href="/contact">Start a project</ButtonLink>
      </section>
    </>
  );
}
