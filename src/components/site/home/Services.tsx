import { services } from '@/content/services';
import { ButtonLink } from '../Button';
import { Place } from './Place';

const steps = [
  {
    name: 'Scope',
    text: 'Define the problem, the constraints, and what “done” means before any code gets written.',
  },
  {
    name: 'Build',
    text: 'Release working software every week, so progress is something you can run, not a status report.',
  },
  {
    name: 'Ship',
    text: 'Deploy, monitor, and hand over a codebase your team can keep running without me.',
  },
];

/** The three services and the way the work goes. The chrome bracket points at the one being read. */
export function Services() {
  return (
    <section id="services">
      <h2>Software that ships. AI that works.</h2>
      {services.map(({ slug, name, tagline, description, goodFit }) => (
        <article className="service" key={slug}>
          <Place half="b" turn={-0.45} />
          <h3>{name}</h3>
          <div>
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
          </div>
        </article>
      ))}
      <div className="service steps">
        <Place half="b" turn={-0.45} />
        <h3>How it goes</h3>
        <ol>
          {steps.map(({ name, text }) => (
            <li key={name}>
              <h4>{name}</h4>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
