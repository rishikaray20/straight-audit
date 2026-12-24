// Walks a journey of the lab shop the way a person does: real presses and real keys. The recorder ignores
// everything a script does to a page, so filling a field from outside would not be a test.
import type { FrameLocator, Locator, Page } from '@playwright/test';
import type { LabJourney, LabStep } from '@straight-audit/lab';

/** Made up, and unlike anything else in the shop, so that finding any of it anywhere means a leak. */
export const PERSON = {
  name: 'Meenakshi Raghunathan',
  phone: '9876501234',
  email: 'meenakshi.r@example.com',
  address: '42 Lotus Lane',
  city: 'Indiranagar',
  state: 'Karnataka',
  pincode: '560038',
} as const;
export const CODE = '583920';
/** Any of these would tell who the shopper is. */
export const TELLS = /meenakshi|raghunathan|98765|01234|lotus|indiranagar|karnataka|560038|583920/i;

export const checkoutIn = (page: Page): Page | FrameLocator =>
  page.frames().length > 1 ? page.frameLocator('iframe[name="fast-checkout"]') : page;

const controlOf = (page: Page, { target }: Exclude<LabStep, { do: 'open' }>): Locator => {
  const root = checkoutIn(page);
  const role = target.role as Parameters<Page['getByRole']>[0];
  return root.getByRole(role, { name: target.name, exact: true }).and(root.locator(target.css));
};

const type = async (page: Page, control: Locator, words: string) => {
  await control.click();
  await control.press('ControlOrMeta+A');
  await page.keyboard.type(words);
};

export const doStep = async (page: Page, site: string, step: LabStep): Promise<void> => {
  if (step.do === 'open') {
    await page.goto(site + step.path);
    return;
  }
  const control = controlOf(page, step);
  if (step.do === 'fill') return type(page, control, step.target.css.includes('otp') ? CODE : PERSON[step.guest]);
  if (step.do === 'untick') return control.uncheck();
  if (step.do !== 'choose') return control.click();
  if (step.target.role !== 'combobox') return control.check();
  await control.focus();
  // A closed list goes to the choice whose first letters are typed.
  await page.keyboard.type(step.option);
};

/** The journey cut before each press that leads to another screen. */
export const screensOf = ({ steps }: LabJourney): LabStep[][] => {
  const screens: LabStep[][] = [[]];
  for (const step of steps) {
    screens.at(-1)?.push(step);
    if (step.do === 'click' && LEADS_ON.has(step.target.css)) screens.push([]);
  }
  return screens.filter((screen) => screen.length > 0);
};
const LEADS_ON = new Set(['#add-to-bag', '#checkout', '#send-code', '#verify-code', '#to-payment', '#go-on']);
