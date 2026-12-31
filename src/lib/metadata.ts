import type { Metadata } from 'next';
import { siteName, siteUrl } from './site';

interface PageDescription {
  title: string;
  description: string;
  /** Address without the domain, such as "/about". */
  path: string;
  /** Title on the shared picture, when it should differ from the default one. */
  picture?: string;
  /** Leaves the name of the site out of the title, for titles that are long on their own. */
  bare?: boolean;
}

/** Metadata of a page for search engines and social networks, all from one title and one description. */
export function pageMetadata({
  title,
  description,
  path,
  picture,
  bare,
}: PageDescription): Metadata {
  const url = `${siteUrl}${path}`;
  const image = picture ? `/og?title=${encodeURIComponent(picture)}` : '/og';
  return {
    title: bare ? { absolute: title } : title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      locale: 'en_US',
      siteName,
      url,
      title,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: picture ?? siteName }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}
