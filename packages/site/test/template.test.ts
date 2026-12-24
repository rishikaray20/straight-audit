import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { ADDRESS, PAGES, pageFor, robots, sitemap, webManifest } from '../plugin/pages.ts';
import { escapeHtml, fillPage } from '../plugin/template.ts';

const folder = fileURLToPath(new URL('../', import.meta.url));
const home = pageFor('/index.html');

describe('page template', () => {
  test('fills words, sentences and shared parts, and escapes them', () => {
    expect(fillPage('<h1>{{app.name}}</h1>', home, () => false)).toBe('<h1>Straight Audit</h1>');
    expect(fillPage('{{app.line|lines}}', home, () => false)).toBe(
      '<span class="line">Shop it yourself.</span> <span class="line">Watch the price.</span>',
    );
    expect(fillPage('{{> base}}', home, () => false)).toBe('/straight-audit/');
    expect(escapeHtml('<b title="a">&</b>')).toBe('&lt;b title=&quot;a&quot;&gt;&amp;&lt;/b&gt;');
  });

  test('stops the build for a word or a part that does not exist', () => {
    expect(() => fillPage('{{no.such.key}}', home, () => false)).toThrow('no.such.key');
    expect(() => fillPage('{{> nothing}}', home, () => false)).toThrow('nothing');
    expect(() => pageFor('other.html')).toThrow('other.html');
  });

  test('shows a block only when its file is there', () => {
    const html = '<!--if:sample-->yes<!--else-->no<!--end--><!--if:panel-->picture<!--end-->';
    expect(fillPage(html, home, () => true)).toBe('yespicture');
    expect(fillPage(html, home, () => false)).toBe('no');
  });

  test.each(PAGES.map(({ file }) => file))('%s leaves nothing unfilled, and marks itself in the menu', (file) => {
    const page = pageFor(file);
    const html = fillPage(readFileSync(`${folder}${file}`, 'utf8'), page, () => true);
    expect(html).not.toContain('{{');
    expect(html).not.toContain('<!--if');
    const marked = html.match(/aria-current="page"/g)?.length ?? 0;
    const inMenu = html.includes(`href="/straight-audit/${page.path}"`) && page.path !== '';
    expect(marked).toBe(inMenu ? 2 : 0);
  });

  test('every page in the folder is in the list', () => {
    const files = readdirSync(folder).filter((name) => name.endsWith('.html'));
    expect(files.sort()).toEqual(PAGES.map(({ file }) => file).sort());
  });
});

describe('files for machines', () => {
  test('the sitemap has each page a person may look for, by its full address', () => {
    expect(sitemap()).toContain(`<loc>${ADDRESS}</loc>`);
    expect(sitemap().match(/<loc>/g)).toHaveLength(4);
    expect(sitemap()).not.toContain('404');
    expect(robots()).toContain(`Sitemap: ${ADDRESS}sitemap.xml`);
  });

  test('the manifest names icons a launcher can cut to shape', () => {
    const { icons, name } = JSON.parse(webManifest('Straight Audit', 'x'));
    expect(name).toBe('Straight Audit');
    expect(icons.filter(({ purpose }: { purpose?: string }) => purpose === 'maskable')).toHaveLength(2);
  });
});
