'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { mainLinks } from '@/content/navigation';
import { useReading } from './blog/ReadingProvider';
import { ReadingBar } from './blog/ReadingBar';
import { ButtonLink } from './Button';
import { Mark } from './Mark';
import { SearchDialog } from './SearchDialog';

/** Tells whether the page is scrolled away from its top. */
function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(scrollY > 30);
    update();
    addEventListener('scroll', update, { passive: true });
    return () => removeEventListener('scroll', update);
  }, []);
  return scrolled;
}

/**
 * The bar at the top. While an article is read, it shows the chapter and the time left.
 * @param props.clear Lets the opening screen show through until the first scroll.
 * @param props.search Offers a search over the articles in place of the contact button.
 */
export function SiteHeader({
  clear = false,
  search = false,
}: {
  clear?: boolean;
  search?: boolean;
}) {
  const menu = useRef<HTMLDialogElement>(null);
  const scrolled = useScrolled();
  const reading = useReading()?.started ?? false;
  const state = reading ? 'reading' : clear && !scrolled ? 'clear' : '';
  const close = () => menu.current?.close();

  return (
    <>
      <header className={`site-header ${state === 'clear' ? state : `on-dark ${state}`}`.trim()}>
        <Link className="home" href="/" aria-label="codewithseb, home">
          <Mark />
        </Link>
        {reading && <ReadingBar />}
        <nav aria-label="Main">
          {mainLinks.map(({ name, href }) => (
            <Link key={href} href={href}>
              {name}
            </Link>
          ))}
          {!search && (
            <ButtonLink href="/contact" size="s">
              Work with me
            </ButtonLink>
          )}
        </nav>
        {search && <SearchDialog />}
        <button type="button" className="menu-button" onClick={() => menu.current?.showModal()}>
          Menu
        </button>
      </header>

      <dialog ref={menu} className="menu-dialog on-dark" aria-label="Menu">
        <button type="button" onClick={close}>
          Close
        </button>
        <nav aria-label="Menu">
          {[...mainLinks, { name: 'Work with me', href: '/contact' }].map(({ name, href }) => (
            <Link key={href} href={href} onClick={close}>
              {name}
            </Link>
          ))}
        </nav>
      </dialog>
    </>
  );
}
