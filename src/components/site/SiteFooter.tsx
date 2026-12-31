import Link from 'next/link';
import { footerGroups } from '@/content/navigation';
import { BracketField } from './BracketField';
import { Mark } from './Mark';

/** Footer: links in three groups above a field of brackets. */
export function SiteFooter() {
  return (
    <footer className="site-footer on-dark">
      <nav aria-label="Footer">
        <Link className="home" href="/" aria-label="codewithseb, home">
          <Mark />
        </Link>
        {footerGroups.map(({ name, links }) => (
          <section key={name}>
            <h2>{name}</h2>
            <ul>
              {links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    {...(link.href.startsWith('http') && { target: '_blank', rel: 'noopener' })}
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
      <BracketField />
      <p>codewithseb, {new Date().getFullYear()}</p>
    </footer>
  );
}
