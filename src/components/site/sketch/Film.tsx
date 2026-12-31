import Image from 'next/image';
import { ButtonLink } from '../Button';
import { Place } from '../stage/Place';

/** Three screens in which the scroll breaks the chrome mark, holds the pieces and locks them again. */
export function Film({ withCode }: { withCode: number }) {
  return (
    <>
      <section className="film whole">
        <Place half="s" turn={-0.35} />
        <h2>I build it.</h2>
      </section>
      <section className="film broken" data-dark="1">
        <Place half="a" turn={1.1} />
        <h2>
          Then I <span>break it</span> on purpose.
        </h2>
        <Place half="b" turn={-1.1} />
      </section>
      <section className="film fixed">
        <Place half="s" turn={0.2} />
        <div>
          <h2>You get the version that held.</h2>
          <div className="says">
            <Image src="/brand/seb.jpg" width={56} height={56} alt="Seb" />
            <p>{withCode} of these tests are public, with code you can run.</p>
          </div>
          <div className="go">
            <ButtonLink href="/blog">See the tests</ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
