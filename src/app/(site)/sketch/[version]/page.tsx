import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ButtonLink } from '@/components/site/Button';
import { LatestArticles } from '@/components/site/home/LatestArticles';
import { Services } from '@/components/site/home/Services';
import { Closing } from '@/components/site/page/Closing';
import { StagePage } from '@/components/site/page/StagePage';
import { Bet } from '@/components/site/sketch/Bet';
import { Film } from '@/components/site/sketch/Film';
import { Repair } from '@/components/site/sketch/Repair';
import { Place } from '@/components/site/stage/Place';
import { countArticlesWithCode, getArticles } from '@/lib/articles';
import '@/styles/home.css';
import '@/styles/sketch.css';

export const metadata: Metadata = { title: 'Sketch', robots: { index: false, follow: false } };

const VERSIONS = ['1', '2', '3'];

/** Addresses of the three sketches. */
export const generateStaticParams = () => VERSIONS.map((version) => ({ version }));

/** The home page with one of three proposals for its second section. Not for the live site. */
export default function SketchPage({ params: { version } }: { params: { version: string } }) {
  if (!VERSIONS.includes(version)) notFound();
  const articles = getArticles();

  return (
    <>
      <nav className="versions" aria-label="Sketches">
        {VERSIONS.map((name) => (
          <Link
            key={name}
            href={`/sketch/${name}`}
            aria-current={name === version ? 'page' : undefined}
          >
            {name}
          </Link>
        ))}
      </nav>
      <StagePage className="home-page sketch">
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
        {version === '1' && <Bet />}
        {version === '2' && <Repair />}
        {version === '3' && <Film withCode={countArticlesWithCode()} />}
        <Services />
        <LatestArticles articles={articles.slice(0, 5)} total={articles.length} />
        <Closing
          title="Let’s build something."
          lead="Tell me what you’re working on and where it’s stuck."
        />
      </StagePage>
    </>
  );
}
