import { ButtonLink } from '@/components/site/Button';
import { LatestArticles } from '@/components/site/home/LatestArticles';
import { QueryRepair } from '@/components/site/home/QueryRepair';
import { Place } from '@/components/site/stage/Place';
import { Services } from '@/components/site/home/Services';
import { Closing } from '@/components/site/page/Closing';
import { StagePage } from '@/components/site/page/StagePage';
import { getArticles } from '@/lib/articles';
import '@/styles/home.css';

const LATEST = 5;

/** Home page. The chrome mark travels through its sections, which keep places for it. */
export default function HomePage() {
  const articles = getArticles();

  return (
    <StagePage className="home-page">
      <section id="hero">
        <Place half="s" turn={0.25} />
        <div className="words">
          <h1>
            I take <span>the hard</span> part.
          </h1>
          <p>
            The architecture call you don&rsquo;t want to make blind. The app that buckles under
            load. The AI that broke when real users arrived.
          </p>
          <div className="go">
            <ButtonLink href="/contact" size="l">
              Start a project
            </ButtonLink>
            <ButtonLink href="/blog" kind="quiet">
              Read the blog
            </ButtonLink>
          </div>
        </div>
      </section>

      <QueryRepair />

      <Services />
      <LatestArticles articles={articles.slice(0, LATEST)} total={articles.length} />

      <Closing
        title="Let’s build something."
        lead="Tell me what you’re working on and where it’s stuck. No pitch, no sales call, just a straight answer on whether I can help."
      />
    </StagePage>
  );
}
