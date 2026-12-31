import type { Metadata } from 'next';
import { ButtonLink } from '@/components/site/Button';
import { Entries, OfferEntry, Steps } from '@/components/site/page/Entries';
import { MessageSection } from '@/components/site/page/MessageSection';
import { NightNotes } from '@/components/site/page/NightNotes';
import { PageHero } from '@/components/site/page/PageHero';
import { Questions } from '@/components/site/page/Questions';
import { StagePage } from '@/components/site/page/StagePage';
import { Toolbox } from '@/components/site/page/Toolbox';
import { StructuredData } from '@/components/site/StructuredData';
import { servicePages } from '@/content/service-pages';
import { pageMetadata } from '@/lib/metadata';
import { breadcrumbSchema, serviceSchema } from '@/lib/schema';

interface Props {
  params: { slug: string };
}

export const dynamicParams = false;

/** One page for each service. */
export function generateStaticParams() {
  return Object.keys(servicePages).map((slug) => ({ slug }));
}

/** Title and description of a service. */
export function generateMetadata({ params }: Props): Metadata {
  return pageMetadata({ ...servicePages[params.slug].meta, path: `/services/${params.slug}` });
}

/** Everything about one service, ending with the contact form. */
export default function ServicePage({ params }: Props) {
  const path = `/services/${params.slug}`;
  const { meta, title, lead, offers, engagements, promises, stack, steps, questions, contact } =
    servicePages[params.slug];

  return (
    <StagePage>
      <StructuredData
        data={[
          serviceSchema(meta.title, meta.description, path),
          breadcrumbSchema([
            { name: 'Services', path: '/services' },
            { name: meta.title, path },
          ]),
        ]}
      />
      <PageHero title={title} lead={lead}>
        <ButtonLink href="#contact" size="l">
          Start a project
        </ButtonLink>
        <ButtonLink href="/services" kind="quiet">
          All services
        </ButtonLink>
      </PageHero>

      <Entries title={offers.title} lead={offers.lead}>
        {offers.items.map((offer) => (
          <OfferEntry key={offer.title} {...offer} />
        ))}
        <Steps steps={steps} />
      </Entries>

      <NightNotes title={promises.title} notes={promises.items} />

      {engagements && (
        <Entries title={engagements.title} lead={engagements.lead}>
          {engagements.items.map((offer) => (
            <OfferEntry key={offer.title} {...offer} />
          ))}
        </Entries>
      )}
      {stack && (
        <Toolbox lead="I pick the right tool for the job, not the loudest one." groups={stack} />
      )}

      <Questions questions={questions} />
      <MessageSection {...contact} />
    </StagePage>
  );
}
