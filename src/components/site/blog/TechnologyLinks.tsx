import Link from 'next/link';
import type { CoveredTechnology } from '@/lib/technologies';

interface TechnologyLinksProps {
  title: string;
  technologies: CoveredTechnology[];
}

/** Links to the lists of articles on technologies, each with the number of articles. */
export function TechnologyLinks({ title, technologies }: TechnologyLinksProps) {
  return (
    <nav className="technologies" aria-label={title}>
      <h2>{title}</h2>
      <ul>
        {technologies.map(({ slug, name, href, articles }) => (
          <li key={slug}>
            <Link href={href} prefetch={false}>
              {name}
              <span>{articles.length}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
