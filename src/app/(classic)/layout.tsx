import type { Metadata } from "next";
import {
  Inter,
  JetBrains_Mono,
  Space_Grotesk,
  Fira_Code,
  Playfair_Display,
} from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Header } from "@/components/layout/Header";
import { getBlogSlugMap } from "@/lib/mdx";
import { siteMetadata, siteSchemas } from "@/lib/site";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const firaCode = Fira_Code({
  weight: ["700"],
  subsets: ["latin"],
  variable: "--font-symbol",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
  style: ["normal", "italic"],
});

export const metadata: Metadata = siteMetadata;

/** Root layout of the pages that still have the previous design. */
export default function ClassicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const blogSlugMap = getBlogSlugMap();
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} ${spaceGrotesk.variable} ${firaCode.variable} ${playfair.variable}`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(siteSchemas),
          }}
        />
      </head>
      <body className="font-sans bg-bg text-text-primary">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Header blogSlugMap={blogSlugMap} />
        <main id="main">{children}</main>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
