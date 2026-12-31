import { services, steps } from '@/content/services';
import { ButtonLink } from '../Button';
import { Entries, Entry, Steps } from '../page/Entries';

/** The three services and the way the work goes. */
export function Services() {
  return (
    <Entries id="services" title="Software that ships. AI that works.">
      {services.map(({ slug, name, tagline, description, goodFit }) => (
        <Entry title={name} key={slug}>
          <p className="tag">{tagline}</p>
          <p>{description}</p>
          <h4>Good fit if</h4>
          <ul>
            {goodFit.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          <ButtonLink href={`/services/${slug}`} kind="quiet">
            More about {name}
          </ButtonLink>
        </Entry>
      ))}
      <Steps steps={steps} />
    </Entries>
  );
}
