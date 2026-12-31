import Image from 'next/image';
import Link from 'next/link';
import { ButtonLink } from '@/components/site/Button';
import { ChromeMark } from '@/components/site/home/ChromeMark';
import { LatestArticles } from '@/components/site/home/LatestArticles';
import { Place } from '@/components/site/home/Place';
import { Services } from '@/components/site/home/Services';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { countArticlesWithCode, getArticles } from '@/lib/articles';
import '@/styles/home.css';

const LATEST = 5;

/** Home page. The chrome mark travels through its sections, which keep places for it. */
export default function HomePage() {
  const articles = getArticles();

  return (
    <div className="home-page">
      <ChromeMark />
      <SiteHeader clear />
      <main id="main" tabIndex={-1}>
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

        <section id="intro">
          <Place half="a" turn={0.5} />
          <h2>I show my work.</h2>
          <div className="me">
            <Image src="/brand/seb.jpg" width={80} height={80} alt="Seb" />
            <p>
              I test it, write down what broke and publish the code.
              <span>{countArticlesWithCode()} articles link to code you can run yourself.</span>
            </p>
          </div>
          <Place half="b" turn={-0.5} />
        </section>

        <Services />
        <LatestArticles articles={articles.slice(0, LATEST)} total={articles.length} />

        <section id="contact">
          <h2>Let&rsquo;s build something.</h2>
          <p>
            Tell me what you&rsquo;re working on and where it&rsquo;s stuck. No pitch, no sales
            call, just a straight answer on whether I can help.
          </p>
          <div className="tagline">
            <Place half="a" turn={0.35} />
            <Link href="/contact">Start a conversation</Link>
            <Place half="b" turn={-0.35} />
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
