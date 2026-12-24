// Measures what an eye would see: hides the words, photographs what is under them, and compares each
// word's colour with the pixel behind it that is hardest to read it against.
import type { Page } from '@playwright/test';

/** WCAG asks 4.5 to 1, and 3 to 1 for words of 24 pixels, or of 18.66 pixels in bold. */
const LEAST = 4.5;
const LEAST_LARGE = 3;

interface Words {
  readonly text: string;
  readonly colour: string;
  readonly alpha: number;
  readonly large: boolean;
  readonly box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
}

/** Every line of words in the window, with the boxes its letters take up. */
const findWords = (page: Page): Promise<Words[]> =>
  page.evaluate(() => {
    const fadeOf = (element: Element | null): number =>
      element ? Number(getComputedStyle(element).opacity) * fadeOf(element.parentElement) : 1;
    const inWindow = ({ x, y, width, height }: DOMRect) =>
      x >= 0 && y >= 0 && x + width <= innerWidth && y + height <= innerHeight && width > 2;
    /** Words under something else are not being read now. */
    const isOnTop = (element: Element, { x, y, width, height }: DOMRect) => {
      const middle = document.elementFromPoint(x + width / 2, y + height / 2);
      return middle !== null && (middle.contains(element) || element.contains(middle));
    };
    const isShown = (element: Element) =>
      // A large amount is one hidden piece of text for the ear, and drawn figures for the eye.
      !element.closest('.world, .heard, .amount-text, .facts:not([data-shown]), noscript, [inert]') &&
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const linesOf = (node: Node) => {
      const element = node.parentElement;
      const text = node.textContent?.trim() ?? '';
      if (!text || !element || !isShown(element)) return [];
      const { fontSize, fontWeight, color } = getComputedStyle(element);
      const size = Number.parseFloat(fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(fontWeight) >= 700);
      const range = document.createRange();
      range.selectNodeContents(node);
      return [...range.getClientRects()]
        .filter((box) => inWindow(box) && isOnTop(element, box))
        .map(({ x, y, width, height }) => ({
          ...{ text: text.slice(0, 50), colour: color, alpha: fadeOf(element), large },
          box: { x, y, width, height },
        }));
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes: Node[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    return nodes.flatMap(linesOf);
  });

const photograph = async (page: Page) => (await page.screenshot({ scale: 'css' })).toString('base64');

const photographWithoutWords = async (page: Page) => {
  // Made by a program, because the policy of the page refuses a style element.
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('*, *::before, *::after { color: transparent !important; transition: none !important }');
    document.adoptedStyleSheets.push(sheet);
  });
  const picture = await photograph(page);
  await page.evaluate(() => void document.adoptedStyleSheets.pop());
  return picture;
};

/** Words that are too faint against some pixel their letters lie on. The two pictures differ exactly
 *  where there are letters. */
export const faintWords = async (page: Page): Promise<string[]> => {
  const words = await findWords(page);
  const pictures = [await photograph(page), await photographWithoutWords(page)];
  return page.evaluate(
    async ({ words, pictures, least, leastLarge }) => {
      const paintOn = (width: number, height: number) => {
        const paint = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
        if (!paint) throw new Error('no canvas to measure on');
        return paint;
      };
      const develop = async (picture: string) => {
        const image = new Image();
        image.src = `data:image/png;base64,${picture}`;
        await image.decode();
        const paint = paintOn(image.width, image.height);
        paint.drawImage(image, 0, 0);
        return paint;
      };
      const [withWords, without] = await Promise.all(pictures.map(develop));
      const dot = paintOn(1, 1);
      const toRgb = (colour: string) => {
        dot.fillStyle = colour;
        dot.fillRect(0, 0, 1, 1);
        return [...dot.getImageData(0, 0, 1, 1).data].slice(0, 3);
      };
      const light = (rgb: readonly number[]) => {
        const [r = 0, g = 0, b = 0] = rgb.map((part) => {
          const share = part / 255;
          return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ratio = (left: number, right: number) => (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
      const pixelsOf = (paint: typeof dot | undefined, { box }: (typeof words)[number]) =>
        paint?.getImageData(box.x, box.y, Math.max(1, box.width), Math.max(1, box.height)).data ?? [];
      const worst = (word: (typeof words)[number]) => {
        const [seen, behind] = [pixelsOf(withWords, word), pixelsOf(without, word)];
        const ink = toRgb(word.colour);
        let lowest = 21;
        let letters = 0;
        for (let at = 0; at < behind.length; at += 4) {
          const ground = [0, 1, 2].map((part) => behind[at + part] ?? 0);
          const change = ground.reduce((sum, value, part) => sum + Math.abs(value - (seen[at + part] ?? 0)), 0);
          if (change < 60) continue;
          letters++;
          const mixed = ink.map((part, index) => part * word.alpha + (ground[index] ?? 0) * (1 - word.alpha));
          lowest = Math.min(lowest, ratio(light(mixed), light(ground)));
        }
        return letters === 0 ? 1 : lowest;
      };
      return words
        .map((word) => ({ word, contrast: worst(word) }))
        .filter(({ word, contrast }) => contrast < (word.large ? leastLarge : least))
        .map(({ word, contrast }) => `${word.text}: ${contrast.toFixed(2)}`);
    },
    { words, pictures, least: LEAST, leastLarge: LEAST_LARGE },
  );
};

/** Nothing is set below 15 pixels, and sentences are set at 16 or more. */
export const smallWords = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((element) => !element.closest('.world, .heard, noscript, svg'))
      .filter((element) => [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim()))
      .filter((element) => Number.parseFloat(getComputedStyle(element).fontSize) < 15)
      .map((element) => `${element.textContent?.trim().slice(0, 40)}`),
  );
