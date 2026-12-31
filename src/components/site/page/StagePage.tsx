import type { ReactNode } from 'react';
import { SiteFooter } from '../SiteFooter';
import { SiteHeader } from '../SiteHeader';
import { ChromeMark } from '../stage/ChromeMark';
import '@/styles/stage-page.css';

interface StagePageProps {
  /** Sections. The chrome mark flies between the places that they keep for it. */
  children: ReactNode;
  className?: string;
}

/** Frame of a page with the chrome mark: the bar, the sections and the footer. */
export function StagePage({ children, className = '' }: StagePageProps) {
  return (
    <div className={`stage-page ${className}`.trim()}>
      <ChromeMark />
      <SiteHeader clear />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
