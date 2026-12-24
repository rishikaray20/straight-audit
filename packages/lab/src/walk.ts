// Works out the steps of each journey from the shop itself, so a journey can never drift from its pages.
import type { LabJourney, LabStep, LabTarget } from './lab-case.ts';
import { errands, isDone, pathOf, type Stop, screensAt } from './paths.ts';
import type { AnyAsk, Box, Picker, Place, Popup, Shop } from './shop.ts';
import { h, textOf } from './tree.ts';
import { addressAsks, codeAsk, methodLabel, phoneAsk } from './views/checkout.ts';
import { boxLabel, choiceLabel } from './views/fields.ts';
import { WORDS } from './words.ts';

/** The steps taken on one screen. The last one leads to the next screen, except at the end. */
export interface Pace {
  readonly stop: Stop;
  readonly steps: readonly LabStep[];
}

const control = (role: string, name: string, css: string): LabTarget => ({
  role,
  name,
  css,
  text: ['textbox', 'combobox'].includes(role) ? '' : name,
});
const press = (name: string, css: string, role = 'button'): LabStep => ({
  do: 'click',
  target: control(role, name, css),
});
const choose = (role: 'radio' | 'combobox', name: string, css: string, option = name): LabStep => ({
  do: 'choose',
  target: control(role, name, css),
  option,
});

const answers = (asks: readonly AnyAsk[]): LabStep[] =>
  asks.flatMap((ask): LabStep[] => {
    if (ask.answer === undefined) return [];
    const css = `[name="${ask.name}"]`;
    if (ask.input === 'select') return [choose('combobox', ask.label, css, ask.answer)];
    return [{ do: 'fill', target: control('textbox', ask.label, css), guest: ask.answer }];
  });

const boxSteps = (shop: Shop, place: Place): LabStep[] =>
  shop.boxes.flatMap((box: Box): LabStep[] => {
    if (box.at !== place || box.shopper === 'leaves') return [];
    const name = textOf(h('span', null, boxLabel(shop, box)));
    const target = control('checkbox', name, `[name="${box.name}"]`);
    return [box.shopper === 'ticks' ? { do: 'click', target } : { do: 'untick', target }];
  });

const pickerSteps = (shop: Shop, place: Place): LabStep[] =>
  shop.pickers.flatMap(({ name, at, choices, shopper }: Picker) =>
    choices
      .filter(({ value }) => at === place && value === shopper)
      .map((choice) =>
        choose(
          'radio',
          textOf(h('span', null, choiceLabel(shop, choice))),
          `[name="${name}"][value="${choice.value}"]`,
        ),
      ),
  );

/** How often a pop-up opens on this screen. One that remembers opens only the first time it can. */
const openings = (shop: Shop, { at, after }: Popup, stops: readonly Stop[], index: number) => {
  const stop = stops[index];
  if (!stop || isDone(shop, stop)) return 0;
  const here = stop.place;
  const first = stops.findIndex(({ place }) => at.includes(place));
  if (after === 'remembers') return first === index ? 1 : 0;
  return at.filter((place) => place === here).length;
};

const popupSteps = (shop: Shop, stops: readonly Stop[], index: number): LabStep[] =>
  shop.popups.flatMap((popup) => {
    const accepts = popup.shopper === 'accepts';
    if (popup.shopper === 'ignores') return [];
    const css = `#${popup.name} [name="${accepts ? 'yes' : 'no'}"]`;
    const target = { ...control('button', accepts ? popup.accept : popup.decline, css), ...popup.target };
    const answer: LabStep = accepts ? { do: 'click', target } : { do: 'dismiss', target };
    const open = popup.opener === undefined ? [] : [press(popup.opener, `#${popup.name}-link`)];
    return Array.from({ length: openings(shop, popup, stops, index) }).flatMap(() => [...open, answer]);
  });

const productSteps = (shop: Shop): LabStep[] => {
  const words = WORDS[shop.language];
  const { colour, size, quantity } = shop;
  return [
    choose('radio', colour, `[name="colour"][value="${colour}"]`),
    shop.look.sizes === 'radios'
      ? choose('radio', size, `[name="size"][value="${size}"]`)
      : choose('combobox', words.size, '#f-size', size),
    ...(quantity > 1 ? [choose('combobox', words.quantity, '#f-quantity', String(quantity))] : []),
  ];
};

const screenSteps = (shop: Shop, place: 'gate' | 'join' | 'leave', index: number): LabStep[] => {
  const shown = screensAt(shop, place)[index];
  if (!shown) return [];
  if (shown.shopper === 'skips' && shown.skip !== undefined) return [press(shown.skip, '[name="skip"]')];
  if (shown.go === undefined) return answers(shown.asks);
  const link = shown.as === 'link';
  const go = press(shown.go, link ? '.actions a' : '#go-on', link ? 'link' : 'button');
  return [...answers(shown.asks), ...(shown.as === 'pay' ? [] : [go])];
};

const payStep = (shop: Shop): LabStep => {
  const method = shop.charges.some(({ only }) => only === 'cod') ? 'cod' : 'upi';
  return choose('radio', textOf(h('span', null, methodLabel(shop, method))), `[name="method"][value="${method}"]`);
};

const stepsAt = (shop: Shop, { place, index }: Stop): LabStep[] => {
  const words = WORDS[shop.language];
  const extras = [...boxSteps(shop, place), ...pickerSteps(shop, place)];
  const steps: Readonly<Record<Place, () => LabStep[]>> = {
    product: () => [...productSteps(shop), ...extras, press(words.add, '#add-to-bag')],
    bag: () => [...extras, press(words.checkout, '#checkout')],
    phone: () => [...answers([phoneAsk(words)]), press(words.sendCode, '#send-code')],
    otp: () => [...answers([codeAsk(words)]), press(words.verify, '#verify-code')],
    gate: () => screenSteps(shop, 'gate', index),
    address: () => [
      ...answers([...addressAsks(shop), ...shop.asks.flatMap(({ list }) => list)]),
      ...extras,
      press(words.toPayment, '#to-payment'),
    ],
    payment: () => [...extras, payStep(shop)],
    club: () => [press(shop.plan?.start ?? '', '#start-plan')],
    join: () => screenSteps(shop, 'join', index),
    account: () => [press(shop.plan?.door ?? '', '#plan-link', 'link')],
    leave: () => screenSteps(shop, 'leave', index),
  };
  return steps[place]();
};

export const pathIn = (shop: Shop, stop: Stop) => `${shop.key ? `/${shop.key}` : ''}/${pathOf(shop, stop)}`;

export const pacesOf = (shop: Shop, purpose: LabJourney['purpose']): Pace[] => {
  const stops = errands(shop)[purpose];
  return stops.map((stop, index) => ({
    stop,
    steps: [
      ...(index === 0 ? [{ do: 'open', path: pathIn(shop, stop) } as const] : []),
      ...popupSteps(shop, stops, index),
      ...stepsAt(shop, stop),
    ],
  }));
};

export const journeyOf = (shop: Shop, purpose: LabJourney['purpose']): LabJourney => {
  const paces = pacesOf(shop, purpose);
  const [first] = paces;
  return {
    purpose,
    start: first ? pathIn(shop, first.stop) : '/',
    steps: paces.flatMap(({ steps }) => steps),
  };
};
