// Takes the picture of each preview card and icon, so that they can never differ from the pages.
import { mkdirSync, writeFileSync } from 'node:fs';
import { type Browser, chromium, type Page } from '@playwright/test';
import { PAGES } from '../plugin/pages.ts';
import { serveSite } from './serve.ts';

const CARD = { width: 800, height: 420 };
const ENLARGED = 1.5;
/** Some places refuse a preview image above 300 KB. */
const LARGEST_IMAGE = 295 * 1024;
const QUALITIES = [86, 82, 78, 74, 70, 62, 54, 46];
/** Packed bytes can read as an email address by chance, and the identity check refuses any address. */
const READS_AS_ADDRESS = /[\w.%+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2}/;

const openCard = async (page: Page, url: string, name: string) => {
  await page.goto('about:blank');
  await page.goto(`${url}scenes/cards.html#${name}`);
  await page.waitForSelector('body[data-ready]');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  // Two frames: one for the cord to be drawn, one for it to be on the screen.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
};

const takeCard = async (page: Page) => {
  for (const quality of QUALITIES) {
    const image = await page.screenshot({ type: 'jpeg', quality });
    if (image.byteLength <= LARGEST_IMAGE && !READS_AS_ADDRESS.test(image.toString('latin1'))) return image;
  }
  throw new Error('no quality gives a preview image that is small enough and free of stray addresses');
};

const drawCards = async (browser: Browser, url: string, folder: string) => {
  const page = await browser.newPage({ viewport: CARD, deviceScaleFactor: ENLARGED, reducedMotion: 'reduce' });
  for (const { image } of PAGES) {
    await openCard(page, url, image);
    writeFileSync(`${folder}/${image}.jpg`, await takeCard(page));
  }
  await page.close();
};

/** The icon as a file of its own: every colour is written into it, because no style sheet comes along. */
const standAlone = (page: Page) =>
  page.evaluate(() => {
    const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const toHex = (colour: string) => {
      if (!paint) return colour;
      paint.fillStyle = colour;
      paint.fillRect(0, 0, 1, 1);
      const parts = [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3);
      return `#${parts.map((part) => part.toString(16).padStart(2, '0')).join('')}`;
    };
    const paintOf = ({ fill, stroke, strokeOpacity, strokeLinejoin }: CSSStyleDeclaration) => ({
      fill: fill === 'none' ? fill : toHex(fill),
      ...(stroke === 'none' ? {} : { stroke: toHex(stroke), 'stroke-linejoin': strokeLinejoin }),
      ...(strokeOpacity === '1' ? {} : { 'stroke-opacity': strokeOpacity }),
    });
    const drawing = document.querySelector('svg');
    if (!drawing) throw new Error('the icon was not drawn');
    for (const shape of drawing.querySelectorAll('path, rect')) {
      const style = getComputedStyle(shape);
      if (style.display === 'none') shape.remove();
      for (const [name, value] of Object.entries(paintOf(style))) shape.setAttribute(name, value);
    }
    for (const shape of [drawing, ...drawing.querySelectorAll('[class]')]) shape.removeAttribute('class');
    for (const name of ['width', 'height', 'role', 'data-detail']) drawing.removeAttribute(name);
    drawing.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    return drawing.outerHTML.replace(/\d+\.\d{2,}/g, (number) => String(Math.round(Number(number) * 10) / 10));
  });

const ICONS = [
  { card: 'small', name: 'icon', sizes: [32] },
  { card: 'icon', name: 'icon', sizes: [180, 192, 512] },
  { card: 'maskable', name: 'maskable', sizes: [192, 512] },
];

const drawIcons = async (browser: Browser, url: string, folder: string) => {
  const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
  for (const { card, name, sizes } of ICONS) {
    await openCard(page, url, card);
    const drawing = await standAlone(page);
    if (card === 'small') writeFileSync(`${folder}/icon.svg`, `${drawing}\n`);
    for (const size of sizes) {
      await page.setViewportSize({ width: size, height: size });
      await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${drawing}`);
      writeFileSync(`${folder}/${name}-${size}.png`, await page.screenshot());
    }
    await page.setViewportSize({ width: 512, height: 512 });
  }
  await page.close();
};

/** `scenes` is the built folder with the cards in it. `dist` is where the images go. */
export const drawImages = async (scenes: string, dist: string): Promise<void> => {
  for (const folder of ['og', 'icons']) mkdirSync(`${dist}/${folder}`, { recursive: true });
  const [site, browser] = await Promise.all([serveSite(scenes), chromium.launch({ channel: 'chromium' })]);
  try {
    await Promise.all([drawCards(browser, site.url, `${dist}/og`), drawIcons(browser, site.url, `${dist}/icons`)]);
  } finally {
    await Promise.all([browser.close(), site.close()]);
  }
};
