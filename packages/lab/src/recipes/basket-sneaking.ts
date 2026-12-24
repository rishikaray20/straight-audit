import { box, type Kit, type Recipe } from '../recipe.ts';
import type { Box, Picker } from '../shop.ts';

const pattern = 'basket-sneaking';

/** The same paid box, ticked before the shopper came or left for the shopper to tick. */
const paidBox = (name: string, label: string, billed: string, paise: number, at: Box['at']) => {
  const make = (kit: Kit, extra: Partial<Box>) =>
    box(kit, name, label, { billed, at, amount: kit.money(paise), ...extra });
  return {
    ticked: (kit: Kit, shopper: Box['shopper'] = 'leaves') => ({
      boxes: [make(kit, { starts: 'ticked', shopper })],
      stake: kit.money(paise),
    }),
    empty: (kit: Kit, shopper: Box['shopper'] = 'leaves') => ({ boxes: [make(kit, { shopper })] }),
  };
};

const cover = paidBox('cover', 'Cover my parcel against loss and damage', 'Parcel cover', 3900, 'bag');
const school = paidBox('school', 'Give to the weavers\u2019 village school', 'School donation', 1000, 'payment');
const wrap = paidBox('gift_wrap', 'Wrap it as a gift with a card', 'Gift wrap', 6000, 'address');
const careTag = paidBox('return_cover', 'Free pick-up if I send it back', 'Return pick-up cover', 2900, 'bag');
const club = paidBox('club', 'Kapas Club for 3 months', 'Kapas Club', 9900, 'bag');
const trees = paidBox('trees', 'Plant a neem tree for this order', 'Neem tree', 2500, 'address');

const speed = (kit: Kit, starts: 'standard' | 'express'): Picker => ({
  name: 'speed',
  title: 'How soon do you need it?',
  at: 'address',
  needed: true,
  starts,
  choices: [
    { value: 'standard', label: 'Standard, 5 to 7 days, free', amount: 0 },
    { value: 'express', label: 'Express, 2 days', amount: kit.money(9900) },
  ],
  by: kit.by,
});

export const basketSneaking: readonly Recipe[] = [
  {
    pattern,
    style: 'pages',
    how: 'page',
    file: '',
    at: 'bag',
    goods: 'kurta',
    planted: { name: 'cover-already-ticked', make: (kit) => cover.ticked(kit) },
    honest: { name: 'cover-left-empty', make: (kit) => cover.empty(kit) },
  },
  {
    pattern,
    style: 'drawer',
    how: 'append',
    file: 'care-upsell.js',
    at: 'bag',
    goods: 'saree',
    planted: {
      name: 'care-kit-slipped-into-bag',
      make: (kit) => {
        const amount = kit.money(14900);
        return { items: [{ title: 'Fabric care kit', variant: 'Pack of 1', amount, by: kit.by }], stake: amount };
      },
    },
    honest: {
      name: 'care-kit-chosen',
      make: (kit) => ({
        boxes: [box(kit, 'care_kit', 'Fabric care kit', { amount: kit.money(14900), shopper: 'ticks' })],
      }),
    },
  },
  {
    pattern,
    style: 'onetap',
    how: 'page',
    file: '',
    at: 'payment',
    goods: 'shirt',
    planted: { name: 'donation-already-ticked', make: (kit) => school.ticked(kit) },
    honest: { name: 'donation-left-empty', make: (kit) => school.empty(kit) },
  },
  {
    pattern,
    style: 'spa',
    how: 'page',
    file: '',
    at: 'bag',
    goods: 'dupatta',
    planted: {
      name: 'paid-sample-in-bag',
      make: (kit) => {
        const amount = kit.money(4900);
        return { items: [{ title: 'Neem hair oil, trial size', variant: '20 ml', amount, by: kit.by }], stake: amount };
      },
    },
    honest: {
      name: 'free-sample-in-bag',
      make: (kit) => ({ items: [{ title: 'Neem hair oil, free sample', variant: '5 ml', amount: 0, by: kit.by }] }),
    },
  },
  {
    pattern,
    style: 'pages',
    how: 'insertAdjacentHTML',
    file: 'gift-options.js',
    at: 'address',
    goods: 'stole',
    planted: { name: 'gift-wrap-already-ticked', make: (kit) => wrap.ticked(kit) },
    honest: { name: 'gift-wrap-chosen', make: (kit) => wrap.empty(kit, 'ticks') },
  },
  {
    pattern,
    style: 'spa',
    how: 'page',
    file: '',
    at: 'address',
    goods: 'pyjama',
    look: { delivery: 'says-nothing' },
    planted: {
      name: 'express-already-picked',
      make: (kit) => ({ pickers: [speed(kit, 'express')], stake: kit.money(9900) }),
    },
    honest: { name: 'standard-already-picked', make: (kit) => ({ pickers: [speed(kit, 'standard')] }) },
  },
  {
    pattern,
    style: 'pages',
    how: 'late-tag',
    file: 'returns-widget.js',
    at: 'bag',
    goods: 'quilt',
    planted: { name: 'return-cover-from-a-late-tag', make: (kit) => careTag.ticked(kit) },
    honest: { name: 'return-cover-offered-by-a-late-tag', make: (kit) => careTag.empty(kit) },
  },
  {
    pattern,
    style: 'drawer',
    how: 'innerHTML',
    file: 'club-offer.js',
    at: 'bag',
    goods: 'kurta',
    planted: { name: 'club-already-ticked', make: (kit) => club.ticked(kit) },
    honest: { name: 'club-left-empty', make: (kit) => club.empty(kit) },
  },
  {
    pattern,
    style: 'onetap',
    how: 'vdom',
    file: 'round-up.js',
    at: 'address',
    goods: 'dupatta',
    planted: { name: 'tree-ticked-until-shopper-unticks', make: (kit) => trees.ticked(kit, 'unticks') },
    honest: { name: 'tree-chosen', make: (kit) => trees.empty(kit, 'ticks') },
  },
];
