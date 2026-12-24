// Draws a view in the real browser and looks at it the way a test needs to.
import axe from 'axe-core';
import { type ComponentChildren, render } from 'preact';
import { page } from 'vitest/browser';
import '../src/tokens.css';

export const host = document.createElement('div');
document.body.style.margin = '0';
document.body.append(host);

export const show = (view: ComponentChildren) => render(view, host);
export const clear = () => render(null, host);

export const findAll = <T extends Element = HTMLElement>(selector: string): T[] => [
  ...host.querySelectorAll<T>(selector),
];
export const find = <T extends Element = HTMLElement>(selector: string): T => {
  const [element] = findAll<T>(selector);
  if (!element) throw new Error(`nothing matches ${selector}`);
  return element;
};
export const textOf = (selector: string) => find(selector).textContent?.replace(/\s+/g, ' ').trim() ?? '';
export const textsOf = (selector: string) =>
  findAll(selector).map((element) => element.textContent?.replace(/\s+/g, ' ').trim() ?? '');

/** The button or link with exactly this name, as a person would look for it. */
export const press = (name: string) => {
  const target = findAll('button, a, summary').find(
    (element) => (element.getAttribute('aria-label') ?? element.textContent) === name,
  );
  if (!target) throw new Error(`no button says ${name}`);
  target.click();
};

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
/** One frame for the first drawing, one for what follows from its size. By then the fonts it uses have
 *  arrived, and no digit is still turning in over its neighbours. */
export const drawn = async () => {
  await nextFrame();
  await document.fonts.ready;
  for (const movement of document.getAnimations()) movement.finish();
  await nextFrame();
};

export const resize = async (width: number, height: number) => {
  await page.viewport(width, height);
  await drawn();
};
export const LAPTOP = [1366, 768] as const;
export const SIZES = [LAPTOP, [390, 844], [360, 780]] as const;

/** What an accessibility check has to say about the view, as text a failing test can show. */
export const accessProblems = async (): Promise<string[]> => {
  const { violations } = await axe.run(host, { resultTypes: ['violations'] });
  return violations.flatMap(({ id, nodes }) => nodes.map(({ target }) => `${id}: ${target.join(' ')}`));
};
