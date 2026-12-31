import Link from 'next/link';

const TABS = [
  { name: 'Articles', href: '/blog' },
  { name: 'Long reads', href: '/blog/long-reads' },
];

/** Switches between all articles and the long ones. */
export function ListTabs({ current }: { current: string }) {
  return (
    <nav className="tabs" aria-label="View">
      {TABS.map(({ name, href }) => (
        <Link
          key={href}
          href={href}
          scroll={false}
          aria-current={href === current ? 'page' : undefined}
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
