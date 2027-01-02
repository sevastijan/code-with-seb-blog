import type { MetadataRoute } from 'next';
import { siteName } from '@/lib/site';

/** Name, colours and icons for a visitor who puts the site on a home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteName,
    short_name: 'Seb',
    start_url: '/',
    display: 'browser',
    background_color: '#dcdde1',
    theme_color: '#08080a',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
