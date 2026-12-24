// Fills the HTML pages at build time, so that every word comes from the copy deck and is on the page
// before any script runs. {{key}} is one string, {{key|lines}} puts each sentence on a line of its own
// and {{> name}} is a shared part.
import { PATTERNS } from '@straight-audit/core';
import { isCopyKey, say } from '@straight-audit/core/copy';
import { RELEASES, SOURCE } from '../src/links.ts';
import { ADDRESS, BASE, type Page } from './pages.ts';

const ENTITIES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (character) => ENTITIES[character] ?? character);

const word = (key: string) => {
  if (!isCopyKey(key)) throw new Error(`the copy deck has no ${key}`);
  return say(key);
};
const wordHtml = (key: string) => escapeHtml(word(key));

const inLines = (key: string) =>
  word(key)
    .split(/(?<=\.)\s+/)
    .map((sentence) => `<span class="line">${escapeHtml(sentence)}</span>`)
    .join(' ');

const meta = (name: 'name' | 'property', key: string, content: string) =>
  `<meta ${name}="${key}" content="${escapeHtml(content)}">`;

const softwareData = () =>
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: say('app.name'),
    description: say('site.home.description'),
    url: ADDRESS,
    downloadUrl: RELEASES,
    applicationCategory: 'BrowserApplication',
    operatingSystem: 'Chrome',
    isAccessibleForFree: true,
    license: `${SOURCE}/blob/main/LICENSE`,
    author: { '@type': 'Person', name: 'Rishika Ray', url: 'https://github.com/rishikaray20' },
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
  }).replaceAll('<', '\\u003c');

const headOf = (page: Page) => {
  const address = `${ADDRESS}${page.path}`;
  const image = `${ADDRESS}og/${page.image}.jpg`;
  const [title, description, share] = [say(page.title), say(page.description), say(page.share)];
  return [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title)}</title>`,
    meta('name', 'description', description),
    `<link rel="canonical" href="${address}">`,
    ...(page.listed ? [] : [meta('name', 'robots', 'noindex')]),
    meta('name', 'theme-color', '#8c0d17'),
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', say('app.name')),
    meta('property', 'og:locale', 'en_IN'),
    meta('property', 'og:url', address),
    meta('property', 'og:title', share),
    meta('property', 'og:description', description),
    meta('property', 'og:image', image),
    meta('property', 'og:image:type', 'image/jpeg'),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('property', 'og:image:alt', say(page.imageAlt)),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', share),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', image),
    meta('name', 'twitter:image:alt', say(page.imageAlt)),
    `<link rel="icon" href="${BASE}icons/icon.svg" type="image/svg+xml">`,
    `<link rel="icon" href="${BASE}icons/icon-32.png" sizes="32x32" type="image/png">`,
    `<link rel="apple-touch-icon" href="${BASE}icons/icon-180.png">`,
    `<link rel="manifest" href="${BASE}site.webmanifest">`,
    `<link rel="preload" href="${BASE}fonts/anek-latin.woff2" as="font" type="font/woff2" crossorigin>`,
    ...(page.path === '' ? [`<script type="application/ld+json">${softwareData()}</script>`] : []),
  ].join('\n    ');
};

const LINKS = [
  ['sample-report.html', 'site.nav.sample'],
  ['how-it-works.html', 'site.nav.how'],
  ['privacy.html', 'site.nav.privacy'],
] as const;

const navLinks = (page: Page) =>
  LINKS.map(([path, key]) => {
    const here = path === page.path ? ' aria-current="page"' : '';
    return `<a href="${BASE}${path}"${here}>${wordHtml(key)}</a>`;
  }).join('');

const holes = PATTERNS.map((_, index) => `<span class="stitch" style="--turn:${index}"></span>`).join('');

const PARTS: Readonly<Record<string, (page: Page) => string>> = {
  head: headOf,
  skip: () => `<a class="skip" href="#main">${wordHtml('site.nav.skip')}</a>`,
  top: (page) =>
    [
      `<header class="top" aria-label="${wordHtml('app.name')}"><a class="brand" href="${BASE}" aria-label="${wordHtml('site.nav.home')}">${wordHtml('app.name')}</a>`,
      `<nav aria-label="${wordHtml('site.nav')}">${navLinks(page)}<a href="${SOURCE}">${wordHtml('site.nav.source')}</a></nav></header>`,
      `<div class="binding" id="binding"><div class="stitches">${holes}</div></div>`,
    ].join(''),
  foot: (page) =>
    [
      `<footer class="foot"><p>${wordHtml('app.footer')}</p>`,
      `<nav aria-label="${wordHtml('site.nav.more')}">${navLinks(page)}<a href="${SOURCE}">${wordHtml('site.nav.source')}</a></nav>`,
      `<p>${wordHtml('site.footer.made')}</p></footer>`,
    ].join(''),
  base: () => BASE,
  releases: () => RELEASES,
};

/** Which optional files are there to be shown. A block for a missing file is left out whole. */
export type Present = (name: string) => boolean;

const CHOICE = /<!--if:([\w-]+)-->([\s\S]*?)(?:<!--else-->([\s\S]*?))?<!--end-->/g;

export const fillPage = (html: string, page: Page, present: Present): string =>
  html
    .replace(CHOICE, (_, name: string, shown: string, otherwise = '') => (present(name) ? shown : otherwise))
    .replace(/\{\{> (\w+)\}\}/g, (_, name: string) => {
      const part = PARTS[name];
      if (!part) throw new Error(`there is no shared part called ${name}`);
      return part(page);
    })
    .replace(/\{\{([\w.-]+)(\|lines)?\}\}/g, (_, key: string, lines?: string) =>
      lines ? inLines(key) : wordHtml(key),
    );
