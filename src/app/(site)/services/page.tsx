import type { Metadata } from 'next';
import { ButtonLink } from '@/components/site/Button';
import { Closing } from '@/components/site/page/Closing';
import { Entries, Entry, Steps } from '@/components/site/page/Entries';
import { PageHero } from '@/components/site/page/PageHero';
import { StagePage } from '@/components/site/page/StagePage';
import { services, steps } from '@/content/services';
import { pageMetadata } from '@/lib/metadata';

export const metadata: Metadata = pageMetadata({
  title: 'AI, Web Development & Consulting Services',
  description:
    'AI automation, production-grade web development, and technical consulting. From custom AI agents to full-stack applications, by the person who writes the code.',
  path: '/services',
});

/** Points of a service under a small heading. */
function Points({ title, items }: { title: string; items: string[] }) {
  return (
    <>
      <h4>{title}</h4>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </>
  );
}

/** All services with what each of them brings. */
export default function ServicesPage() {
  return (
    <StagePage>
      <PageHero
        title="Software that ships. AI that works."
        lead="No agency overhead, no juniors on your budget. You get the person who makes the call and writes the code."
      >
        <ButtonLink href="/contact" size="l">
          Start a project
        </ButtonLink>
      </PageHero>

      <Entries title="Three ways in">
        {services.map(({ slug, name, tagline, description, goodFit, deliverables }) => (
          <Entry title={name} key={slug}>
            <p className="tag">{tagline}</p>
            <p>{description}</p>
            <Points title="Good fit if" items={goodFit} />
            <Points title="What you get" items={deliverables} />
            <ButtonLink href={`/services/${slug}`} kind="quiet">
              More about {name}
            </ButtonLink>
          </Entry>
        ))}
        <Steps steps={steps} />
      </Entries>

      <Closing
        title="Not sure which one fits?"
        lead="Tell me what you’re building. I’ll point you to the right one, or tell you honestly if I’m not it."
      />
    </StagePage>
  );
}
