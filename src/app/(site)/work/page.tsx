import type { Metadata } from 'next';
import { ButtonLink } from '@/components/site/Button';
import { Closing } from '@/components/site/page/Closing';
import { Entries, Entry } from '@/components/site/page/Entries';
import { PageHero } from '@/components/site/page/PageHero';
import { StagePage } from '@/components/site/page/StagePage';
import { projects } from '@/content/projects';

export const metadata: Metadata = {
  title: 'Work',
  description: 'Selected projects showcasing AI automation and web development.',
  alternates: { canonical: 'https://www.codewithseb.com/work' },
};

/** Selected projects, told without numbers that nobody confirmed. */
export default function WorkPage() {
  return (
    <StagePage>
      <PageHero
        title="Projects that delivered."
        lead="Client names stay with the clients. The problems and the way they were solved are below."
      >
        <ButtonLink href="/contact" size="l">
          Start a project
        </ButtonLink>
        <ButtonLink
          href="https://github.com/sevastijan/code-with-seb-blog/tree/main/labs"
          kind="quiet"
        >
          See code you can run
        </ButtonLink>
      </PageHero>

      <Entries title="Selected work">
        {projects.map(({ title, client, year, text, tools }) => (
          <Entry title={title} key={title}>
            <p className="tag">{text}</p>
            <dl>
              <div>
                <dt>Client</dt>
                <dd>
                  {client}, {year}
                </dd>
              </div>
              <div>
                <dt>Built with</dt>
                <dd>{tools.join(', ')}</dd>
              </div>
            </dl>
          </Entry>
        ))}
      </Entries>

      <Closing title="Yours next?" lead="Tell me what you’re working on and where it’s stuck." />
    </StagePage>
  );
}
