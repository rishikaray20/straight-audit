// Reads the files that will be published. Fails on anything missing, said twice, or relative.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { ADDRESS, BASE, PAGES } from '../plugin/pages.ts';
import { DIST, expect, test } from './home.ts';

const read = (file: string) => readFileSync(`${DIST}${file}`, 'utf8');
const head = (html: string) => html.slice(0, html.indexOf('</head>'));
const attribute = (tag: string, name: string) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? '';

/** Each meta tag of a page by its name, with every value it was given. */
const metasOf = (html: string) => {
  const found = new Map<string, string[]>();
  for (const [tag] of head(html).matchAll(/<meta [^>]+>/g)) {
    const name = attribute(tag, 'name') || attribute(tag, 'property');
    if (name) found.set(name, [...(found.get(name) ?? []), attribute(tag, 'content')]);
  }
  return found;
};
const WANTED = [
  ...['description', 'theme-color', 'viewport', 'og:title', 'og:description', 'og:type', 'og:url', 'og:site_name'],
  ...['og:image', 'og:image:width', 'og:image:height', 'og:image:alt', 'og:locale'],
  ...['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt'],
];

/** The file behind an address of the site. A folder is its first page. */
const fileFor = (address: string) => {
  const path = address.slice(BASE.length).split(/[?#]/)[0] ?? '';
  return `${DIST}${path === '' || path.endsWith('/') ? `${path}index.html` : path}`;
};

/** Width and height out of the first frame header of a JPEG. */
const sizeOfJpeg = (bytes: Buffer) => {
  for (let at = 2; at < bytes.length; at += 2 + bytes.readUInt16BE(at + 2)) {
    const kind = bytes[at + 1] ?? 0;
    if (kind >= 0xc0 && kind <= 0xc2) return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) };
  }
  throw new Error('no frame in this image');
};
const sizeOfPng = (bytes: Buffer) => ({ width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) });

test.describe('each page', () => {
  for (const { file, path, image, listed } of PAGES)
    test(`${file} says everything about itself, once, with full addresses`, () => {
      const html = read(file);
      const metas = metasOf(html);
      for (const name of WANTED) {
        expect(metas.get(name), `${name} in ${file}`).toHaveLength(1);
        expect(metas.get(name)?.[0]?.trim(), `${name} in ${file}`).not.toBe('');
      }
      for (const name of ['og:url', 'og:image', 'twitter:image'])
        expect(metas.get(name)?.[0]?.startsWith(ADDRESS), `${name} is a full address`).toBe(true);
      expect(metas.get('theme-color')).toEqual(['#8c0d17']);
      expect(metas.get('og:image')).toEqual([`${ADDRESS}og/${image}.jpg`]);
      expect(metas.has('robots')).toBe(!listed);

      expect(html.match(/<title>/g)).toHaveLength(1);
      expect(html.match(/<h1[ >]/g)).toHaveLength(1);
      expect(html.match(/<html lang="en-IN"/g)).toHaveLength(1);
      const canonical = [...html.matchAll(/<link rel="canonical"[^>]*>/g)].map(([tag]) => attribute(tag, 'href'));
      expect(canonical).toEqual([`${ADDRESS}${path}`]);
    });

  test('no two pages share a title, a description or a picture', () => {
    const all = PAGES.map(({ file }) => ({ metas: metasOf(read(file)), html: read(file) }));
    const titles = all.map(({ html }) => html.match(/<title>([^<]+)</)?.[1]);
    expect(new Set(titles).size).toBe(PAGES.length);
    for (const name of ['description', 'og:title', 'og:image', 'og:url'])
      expect(new Set(all.map(({ metas }) => metas.get(name)?.[0])).size, name).toBe(PAGES.length);
  });

  for (const { file } of PAGES)
    test(`${file} names only files that are there, and none from another place`, () => {
      const html = read(file);
      const links = [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(([, address = '']) => address);
      const files = [...html.matchAll(/<(?:link|script|img|iframe)\b[^>]*?(?:href|src)="([^"]*)"[^>]*>/g)]
        .filter(([tag]) => !tag.includes('rel="canonical"'))
        .map(([, address = '']) => address);
      expect(files.filter((address) => !address.startsWith(BASE))).toEqual([]);
      const own = [...files, ...links].filter((address) => address.startsWith(BASE));
      expect(own.filter((address) => !existsSync(fileFor(address)))).toEqual([]);
      const away = links.filter((address) => !address.startsWith(BASE) && !address.startsWith('#'));
      expect(away.filter((address) => !address.startsWith('https://'))).toEqual([]);
    });
});

test.describe('shared files', () => {
  test('preview images are 1200 by 630 and under 300 KB', () => {
    for (const { image } of PAGES) {
      const bytes = readFileSync(`${DIST}og/${image}.jpg`);
      expect(sizeOfJpeg(bytes)).toEqual({ width: 1200, height: 630 });
      expect(bytes.length).toBeLessThan(300_000);
    }
  });

  test('icons have the sizes they claim', () => {
    const icons = readdirSync(`${DIST}icons`).filter((name) => name.endsWith('.png'));
    expect(icons.sort()).toEqual(
      ['icon-180', 'icon-192', 'icon-32', 'icon-512', 'maskable-192', 'maskable-512'].map((name) => `${name}.png`),
    );
    for (const name of icons) {
      const side = Number(name.match(/\d+/)?.[0]);
      expect(sizeOfPng(readFileSync(`${DIST}icons/${name}`))).toEqual({ width: side, height: side });
    }
    expect(read('icons/icon.svg')).toMatch(/^<svg [^>]*viewBox/);
    expect(read('icons/icon.svg')).not.toMatch(/class=|var\(|oklch/);
    for (const { src } of JSON.parse(read('site.webmanifest')).icons)
      expect(existsSync(`${DIST}${src.slice(BASE.length)}`), src).toBe(true);
  });

  test('every page may load only its own files, and says so before it loads any', () => {
    for (const file of [...PAGES.map((page) => page.file), 'shop/index.html']) {
      const html = read(file);
      const at = html.indexOf('http-equiv="Content-Security-Policy"');
      expect(at, file).toBeGreaterThan(0);
      expect(html.search(/<(?:script|link|style|title)\b/), file).toBeGreaterThan(at);
      const [, policy = ''] = /Content-Security-Policy" content="([^"]*)"/.exec(html) ?? [];
      expect(policy, file).toContain("default-src 'none'; script-src 'self'; style-src 'self';");
      expect(policy, file).not.toMatch(/https?:|\*|unsafe-eval/);
    }
  });

  test('the first page describes the program, and claims no ratings', () => {
    const json = read('index.html').match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
    const about = JSON.parse(json ?? '{}');
    expect(about).toMatchObject({ '@type': 'SoftwareApplication', url: ADDRESS });
    expect(JSON.stringify(about)).not.toMatch(/aggregateRating|"review/i);
  });

  test('robots and the sitemap name the pages to be found', () => {
    const listed = [...read('sitemap.xml').matchAll(/<loc>([^<]+)</g)].map(([, address]) => address);
    expect(listed).toEqual(PAGES.filter((page) => page.listed).map(({ path }) => `${ADDRESS}${path}`));
    expect(read('robots.txt')).toContain(`${ADDRESS}sitemap.xml`);
  });

  test('the first page needs under 90 KB of script and under 110 KB of fonts', () => {
    const html = read('index.html');
    const scripts = [...html.matchAll(/(?:src|href)="([^"]+\.js)"/g)].map(([, address = '']) =>
      address.slice(BASE.length),
    );
    const shop = ['shop/page.js', 'shop/shop.js', 'shop/care-upsell.js', 'shop/checkout-fees.js'];
    const packed = (files: string[]) => files.reduce((sum, file) => sum + gzipSync(read(file), { level: 9 }).length, 0);
    test
      .info()
      .annotations.push(
        { type: 'script, gzip bytes', description: String(packed(scripts)) },
        { type: 'practice shop script, gzip bytes', description: String(packed(shop)) },
      );
    expect(packed([...scripts, ...shop])).toBeLessThan(90 * 1024);
    const fonts = readdirSync(`${DIST}fonts`);
    expect(fonts.length).toBeGreaterThan(0);
    const bytes = fonts.reduce((sum, name) => sum + statSync(`${DIST}fonts/${name}`).size, 0);
    expect(bytes).toBeLessThan(110 * 1024);
  });

  test('no style falls back to black or grey shadows', () => {
    const styles = readdirSync(`${DIST}assets`).filter((name) => name.endsWith('.css'));
    for (const name of styles) expect(read(`assets/${name}`)).not.toMatch(/rgba?\(0[ ,]+0[ ,]+0|#000\b|#0000/);
  });
});
