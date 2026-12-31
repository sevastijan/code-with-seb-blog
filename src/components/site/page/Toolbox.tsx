import Link from 'next/link';
import type { ToolGroup } from '@/content/service-pages/types';
import { findTechnology } from '@/lib/technologies';

/** One tool. It leads to its articles, with their number, when the blog has any. */
function Tool({ name }: { name: string }) {
  const technology = findTechnology(name);
  if (!technology) return <>{name}</>;

  const count = technology.articles.length;
  return (
    <Link href={technology.href} prefetch={false}>
      {name}
      <sup aria-hidden="true">{count}</sup>
      <span className="visually-hidden">
        , {count} {count === 1 ? 'article' : 'articles'}
      </span>
    </Link>
  );
}

/** Tools by kind, set large enough to be scanned at a glance. */
export function Toolbox({ lead, groups }: { lead: string; groups: ToolGroup[] }) {
  return (
    <section className="toolbox">
      <h2>Tools of the trade</h2>
      <p>{lead}</p>
      <dl>
        {groups.map(({ title, items }) => (
          <div key={title}>
            <dt>{title}</dt>
            <dd>
              <ul>
                {items.map((item) => (
                  <li key={item}>
                    <Tool name={item} />
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
