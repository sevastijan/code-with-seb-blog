import type { Metadata } from 'next';

/** Address of the live site, without a trailing slash. */
export const siteUrl = 'https://www.codewithseb.com';

/** Name of the site in titles and shared links. */
export const siteName = 'Code With Seb';

/** Metadata of the root layout. Pages override what differs. */
export const siteMetadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Code With Seb — Senior Software Developer & AI Specialist',
    template: '%s | Code With Seb',
  },
  description:
    'Senior software developer & AI specialist. I help startups and scale-ups ship faster with AI-powered development, custom agents, and hands-on engineering.',
  keywords: [
    'senior software developer',
    'AI automation',
    'AI agents',
    'web development',
    'Next.js',
    'React',
    'TypeScript',
    'technical consulting',
    'AI strategy',
    'MVP development',
  ],
  authors: [{ name: 'Sebastian Sleczka', url: siteUrl }],
  creator: 'Sebastian Sleczka',
  publisher: 'Code With Seb',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: siteUrl,
    siteName: 'Code With Seb',
    title: 'Code With Seb — Senior Software Developer & AI Specialist',
    description:
      'I help startups and scale-ups ship faster with AI-powered development, custom agents, and hands-on engineering.',
    images: [
      {
        url: '/og',
        width: 1200,
        height: 630,
        alt: 'Code With Seb',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Code With Seb — Senior Software Developer & AI Specialist',
    description:
      'I help startups and scale-ups ship faster with AI-powered development, custom agents, and hands-on engineering.',
    images: ['/og'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  alternates: {
    canonical: siteUrl,
  },
};

const personSchema = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Sebastian Sleczka',
  url: siteUrl,
  jobTitle: 'Senior Software Developer & AI Specialist',
  description:
    'Senior software developer and AI specialist helping startups ship faster with AI-powered development and hands-on engineering.',
  sameAs: [
    'https://github.com/sevastijan',
    'https://www.linkedin.com/in/sebastiansleczka/',
    'https://www.youtube.com/@CodeWithSeb',
    'https://www.instagram.com/codewithseb/',
  ],
  knowsAbout: [
    'Artificial Intelligence',
    'AI Agents',
    'Software Engineering',
    'Next.js',
    'React',
    'TypeScript',
    'Software Architecture',
    'Code Review',
  ],
};

const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'Code With Seb',
  url: siteUrl,
  description:
    'Senior software developer & AI specialist. Blog about AI, web development, and building products.',
  author: { '@type': 'Person', name: 'Sebastian Sleczka' },
  potentialAction: {
    '@type': 'SearchAction',
    target: `${siteUrl}/blog?q={search_term_string}`,
    'query-input': 'required name=search_term_string',
  },
};

const businessSchema = {
  '@context': 'https://schema.org',
  '@type': 'ProfessionalService',
  name: 'Code With Seb',
  url: siteUrl,
  description:
    'AI automation, web development, and technical consulting for startups and scale-ups.',
  founder: { '@type': 'Person', name: 'Sebastian Sleczka' },
  areaServed: 'Worldwide',
  serviceType: [
    'AI Automation',
    'AI Agent Development',
    'Web Application Development',
    'Technical Consulting',
    'Architecture Review',
  ],
  priceRange: '$$$',
  address: {
    '@type': 'PostalAddress',
    addressCountry: 'PL',
  },
};

/** Structured data that describes the author, the site and the services. */
export const siteSchemas = [personSchema, websiteSchema, businessSchema];
