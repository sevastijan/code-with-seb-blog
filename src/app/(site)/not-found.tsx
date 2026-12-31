import { ButtonLink } from '@/components/site/Button';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';

/** Shown for an address that leads nowhere. */
export default function NotFound() {
  return (
    <>
      <SiteHeader search />
      <main id="main" tabIndex={-1} className="missing">
        <h1>This page does not exist.</h1>
        <p>The address may be old or mistyped. The search in the bar covers every article.</p>
        <ButtonLink href="/blog">Go to the blog</ButtonLink>
      </main>
      <SiteFooter />
    </>
  );
}
