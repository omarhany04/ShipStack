import type { MetadataRoute } from 'next';
import { site } from '@/content/site';
import { siteUrl } from '@/lib/metadata';

export default function sitemap(): MetadataRoute.Sitemap {
  return site.pages.map((page) => ({
    url: `${siteUrl}${page.route === '/' ? '' : page.route}`,
    priority: page.route === '/' ? 1 : 0.7,
  }));
}
