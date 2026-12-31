import { notFound } from 'next/navigation';

/** Sends every unknown address to the "not found" page, which two root layouts would otherwise leave without a design. */
export default function MissingPage() {
  notFound();
}
