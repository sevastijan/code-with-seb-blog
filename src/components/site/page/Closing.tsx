import Link from 'next/link';
import { Place } from '../stage/Place';

interface ClosingProps {
  title: string;
  lead: string;
  /** The link between the brackets. The contact page by default. */
  link?: { name: string; href: string };
}

/** Last section of a page: an invitation held between the two halves of the mark. */
export function Closing({
  title,
  lead,
  link = { name: 'Start a conversation', href: '/contact' },
}: ClosingProps) {
  return (
    <section className="closing">
      <h2>{title}</h2>
      <p>{lead}</p>
      <div className="tagline">
        <Place half="a" turn={0.35} />
        <Link href={link.href}>{link.name}</Link>
        <Place half="b" turn={-0.35} />
      </div>
    </section>
  );
}
