import type { Metadata } from 'next';
import Image from 'next/image';
import { ButtonLink } from '@/components/site/Button';
import { Closing } from '@/components/site/page/Closing';
import { Entries, Entry } from '@/components/site/page/Entries';
import { PageHero } from '@/components/site/page/PageHero';
import { StagePage } from '@/components/site/page/StagePage';
import { Toolbox } from '@/components/site/page/Toolbox';
import { Place } from '@/components/site/stage/Place';
import { principles, tools } from '@/content/about';

export const metadata: Metadata = {
  title: 'About — Sebastian Sleczka',
  description:
    'Senior software developer and AI specialist with 10+ years of experience. I help startups ship faster with AI-powered development, custom agents, and hands-on engineering.',
  alternates: { canonical: 'https://www.codewithseb.com/about' },
  openGraph: {
    images: ['/og'],
    title: 'About — Sebastian Sleczka',
    description:
      'Senior software developer and AI specialist with 10+ years of experience building products that matter.',
  },
};

/** What it is like to work with Seb: the principles, the tools and no biography. */
export default function AboutPage() {
  return (
    <StagePage>
      <PageHero
        title="Your project. My problem."
        lead="Once I take it on, it is mine to solve. No excuses, no finger-pointing, just working software."
      >
        <ButtonLink href="/contact" size="l">
          Start a project
        </ButtonLink>
        <ButtonLink href="/services" kind="quiet">
          See what I do
        </ButtonLink>
      </PageHero>

      <section className="statement">
        <Place half="a" turn={0.5} />
        <Image src="/brand/seb.jpg" width={112} height={112} alt="Seb" />
        <h2>Good code is the easy half.</h2>
        <p>
          The other half is owning the outcome, saying clearly what is going on, and remembering
          that software exists to solve real problems for real people. That is why I work with a
          handful of clients at a time, and write down everything I learn along the way.
        </p>
        <ButtonLink href="/blog" kind="quiet">
          Read what I learned
        </ButtonLink>
      </section>

      <Entries title="What you can hold me to">
        {principles.map(({ title, text }) => (
          <Entry title={title} key={title}>
            <p className="tag">{text}</p>
          </Entry>
        ))}
      </Entries>

      <Toolbox lead="I pick the right tool for the job, not the trendiest one." groups={tools} />

      <Closing
        title="Let’s build something."
        lead="Tell me what you’re working on. No pitch decks, no sales calls, just a real conversation."
      />
    </StagePage>
  );
}
