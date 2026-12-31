/** A link in the menu or in the footer. */
export interface NavigationLink {
  name: string;
  href: string;
}

/** Links of the bar at the top. */
export const mainLinks: NavigationLink[] = [
  { name: 'Services', href: '/services' },
  { name: 'Blog', href: '/blog' },
  { name: 'About', href: '/about' },
];

/** Links of the footer, in groups. */
export const footerGroups: { name: string; links: NavigationLink[] }[] = [
  {
    name: 'Services',
    links: [
      { name: 'Software Engineering', href: '/services/development' },
      { name: 'AI Engineering', href: '/services/ai' },
      { name: 'Technical Consulting', href: '/services/consulting' },
      { name: 'All services', href: '/services' },
    ],
  },
  {
    name: 'Explore',
    links: [
      { name: 'Blog', href: '/blog' },
      { name: 'Work', href: '/work' },
      { name: 'About', href: '/about' },
      { name: 'Contact', href: '/contact' },
    ],
  },
  {
    name: 'Connect',
    links: [
      { name: 'GitHub', href: 'https://github.com/sevastijan' },
      { name: 'YouTube', href: 'https://www.youtube.com/@CodeWithSeb' },
      { name: 'LinkedIn', href: 'https://www.linkedin.com/in/sebastiansleczka/' },
      { name: 'Instagram', href: 'https://www.instagram.com/codewithseb/' },
    ],
  },
];
