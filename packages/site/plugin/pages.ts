// The pages of the site and what each says about itself to a search engine and in a shared link.
import type { CopyKey } from '@straight-audit/core/copy';

export const BASE = '/straight-audit/';
export const ADDRESS = `https://rishikaray20.github.io${BASE}`;

export interface Page {
  readonly file: string;
  /** Path after the base. The first page is the base itself. */
  readonly path: string;
  readonly title: CopyKey;
  readonly description: CopyKey;
  readonly share: CopyKey;
  readonly image: string;
  readonly imageAlt: CopyKey;
  /** False for a page nobody should find by searching. */
  readonly listed: boolean;
}

export const PAGES: readonly Page[] = [
  {
    file: 'index.html',
    path: '',
    title: 'site.home.title',
    description: 'site.home.description',
    share: 'site.home.share',
    image: 'home',
    imageAlt: 'site.home.image',
    listed: true,
  },
  {
    file: 'sample-report.html',
    path: 'sample-report.html',
    title: 'site.sample.title',
    description: 'site.sample.description',
    share: 'site.sample.share',
    image: 'sample',
    imageAlt: 'site.sample.image',
    listed: true,
  },
  {
    file: 'how-it-works.html',
    path: 'how-it-works.html',
    title: 'site.how.title',
    description: 'site.how.description',
    share: 'site.how.share',
    image: 'how',
    imageAlt: 'site.how.image',
    listed: true,
  },
  {
    file: 'privacy.html',
    path: 'privacy.html',
    title: 'site.privacy.title',
    description: 'site.privacy.description',
    share: 'site.privacy.share',
    image: 'privacy',
    imageAlt: 'site.privacy.image',
    listed: true,
  },
  {
    file: '404.html',
    path: '404.html',
    title: 'site.missing.pageTitle',
    description: 'site.missing.description',
    share: 'site.missing.share',
    image: 'missing',
    imageAlt: 'site.missing.image',
    listed: false,
  },
];

export const pageFor = (file: string): Page => {
  const page = PAGES.find((candidate) => file.endsWith(candidate.file));
  if (!page) throw new Error(`${file} has no entry in the list of pages`);
  return page;
};

export const sitemap = () =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...PAGES.filter(({ listed }) => listed).map(({ path }) => `  <url><loc>${ADDRESS}${path}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');

export const robots = () => `User-agent: *\nAllow: /\n\nSitemap: ${ADDRESS}sitemap.xml\n`;

export const webManifest = (name: string, description: string) =>
  JSON.stringify(
    {
      name,
      short_name: name,
      description,
      start_url: BASE,
      display: 'browser',
      background_color: '#8c0d17',
      theme_color: '#8c0d17',
      icons: [
        { src: `${BASE}icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
        { src: `${BASE}icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
        { src: `${BASE}icons/maskable-192.png`, sizes: '192x192', type: 'image/png', purpose: 'maskable' },
        { src: `${BASE}icons/maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    null,
    2,
  );
