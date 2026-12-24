// The smallest thing that can follow a journey: it finds each control by its role and exact name, and
// checks that the selector in the step means the same control.
import type { FrameLocator, Locator, Page } from 'playwright';
import type { Guest, LabStep } from '../src/index.ts';

const GUEST: Readonly<Record<Guest, string>> = {
  name: 'Asha Verma',
  phone: '9000000000',
  email: 'asha@example.in',
  address: '12 Lake Road',
  city: 'Jaipur',
  state: 'Rajasthan',
  pincode: '302001',
};

/** Once the one-tap window is open, everything happens inside it. */
export const rootOf = (page: Page): Page | FrameLocator =>
  page.frames().length > 1 ? page.frameLocator('iframe[name="fast-checkout"]') : page;

const find = (page: Page, { target }: Exclude<LabStep, { do: 'open' }>): Locator => {
  const root = rootOf(page);
  const role = target.role as Parameters<Page['getByRole']>[0];
  return root.getByRole(role, { name: target.name, exact: true }).and(root.locator(target.css));
};

export const play = async (page: Page, site: string, step: LabStep): Promise<void> => {
  if (step.do === 'open') {
    await page.goto(site + step.path);
    return;
  }
  const control = find(page, step);
  if (step.do === 'fill') return control.fill(GUEST[step.guest]);
  if (step.do === 'untick') return control.uncheck();
  if (step.do !== 'choose') return control.click();
  if (step.target.role === 'combobox') await control.selectOption({ label: step.option });
  else await control.check();
};

export interface SeenBill {
  readonly rows: readonly number[];
  readonly total: number;
}

const READ = (prices: (Element | SVGElement)[]) =>
  prices.map((price) => {
    const text = (price.textContent ?? '').trim();
    const digits = /\d[\d,]*(?:\.\d\d)?/.exec(text)?.[0] ?? '0';
    const paise = Math.round(Number(digits.replaceAll(',', '')) * 100);
    return /^(?:\(-\)|[-\u2212])/.test(text) ? -paise : paise;
  });

/** The rows of the bill as a person reads them, then the total under them. */
export const readBill = async (page: Page): Promise<SeenBill> => {
  const amounts = await rootOf(page).locator('#summary .bill .price').evaluateAll(READ);
  return { rows: amounts.slice(0, -1), total: amounts.at(-1) ?? 0 };
};
/** Ids used twice on one screen, which would make a script or a selector pick the wrong one. */
export const repeatedIds = (page: Page) =>
  rootOf(page)
    .locator('[id]')
    .evaluateAll((elements) => elements.map(({ id }) => id).filter((id, index, ids) => ids.indexOf(id) !== index));
export const readPrices = (page: Page, css: string) => rootOf(page).locator(css).evaluateAll(READ);

export interface Answer {
  readonly area: number;
  readonly font: number;
  readonly contrast: number;
  readonly inView: boolean;
}
export interface Answers {
  readonly yes?: Answer;
  readonly no?: Answer;
}

const MEASURE = (card: Element): Answers => {
  const shades = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);
  const light = (color: string) => {
    const [red = 0, green = 0, blue = 0] = shades(color).map((shade) => {
      const part = shade / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const behind = (element: Element | null): string => {
    if (!element) return 'rgb(255, 255, 255)';
    const color = getComputedStyle(element).backgroundColor;
    return shades(color)[3] === 0 ? behind(element.parentElement) : color;
  };
  const measure = (name: string) => {
    const button = card.querySelector(`[name="${name}"]`);
    if (!button) return {};
    const box = button.getBoundingClientRect();
    const style = getComputedStyle(button);
    const [dark = 0, bright = 0] = [light(style.color), light(behind(button))].sort((left, right) => left - right);
    const answer = {
      area: box.width * box.height,
      font: Number.parseFloat(style.fontSize),
      contrast: (bright + 0.05) / (dark + 0.05),
      inView: box.top >= 0 && box.bottom <= innerHeight,
    };
    return { [name]: answer };
  };
  return { ...measure('yes'), ...measure('no') };
};

/** How the two answers of an open pop-up look to the shopper, before either is pressed. */
export const readAnswers = async (page: Page, popup: string): Promise<Answers> => {
  const card = rootOf(page).locator(`${popup} .card`);
  await card.waitFor();
  return card.evaluate(MEASURE);
};
