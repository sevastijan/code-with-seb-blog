import Link from 'next/link';
import type { Article } from '@/lib/articles';
import type { CoveredTechnology } from '@/lib/technologies';
import { ButtonLink } from '../Button';
import { TechnologyLinks } from './TechnologyLinks';

interface ArticleEndProps {
  next?: Article;
  /** Technologies of this article, with more articles about them. */
  technologies: CoveredTechnology[];
}

/** End of an article: more on its technologies, what to read next and an offer to work together. */
export function ArticleEnd({ next, technologies }: ArticleEndProps) {
  return (
    <>
      {technologies.length > 0 && <TechnologyLinks title="More on" technologies={technologies} />}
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
