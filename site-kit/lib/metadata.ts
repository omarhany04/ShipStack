import type { Metadata } from 'next';
import { site } from '@/content/site';

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export function getPageMetadata(route: string): Metadata {
  const page = site.pages.find((entry) => entry.route === route);
  const isHome = route === '/';
  const title = isHome ? `${site.name} | ${site.tagline}` : `${page?.name ?? site.name} | ${site.name}`;
  const description = page?.description || site.description;
  const image = page?.sections.find((section) => section.image)?.image;

  return {
    title,
    description,
    alternates: { canonical: route },
    openGraph: {
      title,
      description,
      url: route,
      siteName: site.name,
      locale: site.language,
      type: 'website',
      images: image ? [{ url: image.src, alt: image.alt }] : undefined,
    },
  };
}
