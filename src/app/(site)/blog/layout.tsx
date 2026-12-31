import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/site/SiteFooter';
import '@/styles/blog.css';

/** Frame of the blog. Pages bring their own bar, because an article shows its progress in it. */
export default function BlogLayout({ children }: { children: ReactNode }) {
  return (
    <div className="blog-page">
      {children}
      <SiteFooter />
    </div>
  );
}
