// The only place where the runner touches a page. Everything passes through `activate`, which refuses whatever
// pays or places an order, whoever asks for it and however it was found.
import type { ReplayStep } from '@straight-audit/core';
import type { Locator } from 'playwright';
import type { Described, Prepared } from '../page/api.ts';
import { refusalOf } from '../paying.ts';
import type { Found } from './find.ts';
import { type Guest, typedFor } from './guest.ts';

export type Aimed = Exclude<ReplayStep, { do: 'open' }>;

export type Pressed =
  | { readonly done: true; readonly told: Described; readonly isOn: boolean | null }
  | { readonly done: false; readonly refused: string };

/** Clicks what the shopper sees: the box, or the label drawn in its place. */
const click = async (control: Locator, { isBehindLabel }: Described) => {
  if (!isBehindLabel) return control.click();
  const label = await control.evaluateHandle((element) => (element as HTMLInputElement).labels?.[0] ?? element);
  await label.asElement()?.click();
};

/** Real keys, so that the page hears the same as from a person. What a browser had filled in goes first. */
const write = async (control: Locator, text: string) => {
  await control.click();
  await control.press('ControlOrMeta+a');
  await control.press('Delete');
  await control.pressSequentially(text);
};

const pick = (control: Locator, option: string) => control.selectOption({ label: option });

const isList = (control: Locator) => control.evaluate((element) => element instanceof HTMLSelectElement);

/** A choice can lead on by itself. Its page is then gone, and there is nothing to wait for. */
const GONE_MS = 500;
const isOn = (control: Locator): Promise<boolean | null> =>
  control
    .evaluate(
      (element) => {
        if (element instanceof HTMLInputElement && /^(?:checkbox|radio)$/.test(element.type)) return element.checked;
        const said = element.getAttribute('aria-checked') ?? element.getAttribute('aria-selected');
        return said === null ? null : said === 'true';
      },
      undefined,
      { timeout: GONE_MS },
    )
    .catch(() => null);

const act = async (step: Aimed, control: Locator, told: Described, guest: Guest): Promise<void> => {
  if (step.do === 'fill') {
    const text = typedFor(guest, step.guest);
    return (await isList(control)) ? void (await pick(control, text)) : write(control, text);
  }
  if (step.do === 'choose' && (await isList(control))) return void (await pick(control, step.option));
  // A box that is already as the step wants it would be turned the other way by a click.
  if (step.do === 'untick' && (await isOn(control)) === false) return;
  return click(control, told);
};

const describe = (control: Locator): Promise<Described> =>
  control.evaluate((element) => (globalThis as unknown as Prepared).straightAuditRunner.describe(element));

/** Null when the page is gone, which is the ordinary end of a press that leads on. */
const stoppedIn = (found: Found): Promise<string[] | null> =>
  found.frame.evaluate(() => (globalThis as unknown as Prepared).straightAuditRunner.stopped()).catch(() => null);

export const activate = async (found: Found, step: Aimed, guest: Guest): Promise<Pressed> => {
  const { control } = found;
  const told = await describe(control);
  const refusal = refusalOf(told);
  if (refusal !== null) return { done: false, refused: refusal };
  const before = (await stoppedIn(found))?.length ?? 0;
  await act(step, control, told, guest);
  const stopped = await stoppedIn(found);
  const late = stopped?.[before];
  if (late !== undefined) return { done: false, refused: late };
  return { done: true, told, isOn: told.isChoice ? await isOn(control) : null };
};
