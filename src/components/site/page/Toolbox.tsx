import type { ToolGroup } from '@/content/service-pages/types';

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
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
