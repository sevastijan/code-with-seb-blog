import type { Metadata } from 'next';
import { JetBrains_Mono } from 'next/font/google';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { StructuredData } from '@/components/site/StructuredData';
import { siteMetadata, siteSchemas } from '@/lib/site';
import '@/styles/base.css';
import '@/styles/button.css';
import '@/styles/header.css';
import '@/styles/search.css';
import '@/styles/footer.css';

// Stack Sans is newer than the font list of this Next.js version, so its files live in the repository.
// They are public because the e-mails use them as well.
const text = localFont({
  src: '../../../public/fonts/stack-sans-text-latin.woff2',
  weight: '300 700',
  variable: '--font-text',
  display: 'swap',
});
const notch = localFont({
  src: '../../../public/fonts/stack-sans-notch-latin.woff2',
  weight: '400 700',
  variable: '--font-notch',
  display: 'swap',
});
const code = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-code',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = siteMetadata;

/** Root layout of the site. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${text.variable} ${notch.variable} ${code.variable}`}>
      <head>
        <StructuredData data={siteSchemas} />
      </head>
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
