import { isTicked } from '../bill.ts';
import { price } from '../money.ts';
import { box, type Kit } from '../recipe.ts';
import type { Box, Picker } from '../shop.ts';
import { h, textOf } from '../tree.ts';
import { bottle, lungi, towel } from './goods.ts';
import { OWN_HTML, pairs } from './pairs.ts';

const CARE = [
  { value: 'none', label: 'No care plan', amount: 0 },
  { value: 'one', label: 'Care plan, 1 year', amount: 18000 },
  { value: 'three', label: 'Care plan, 3 years', amount: 42000 },
];
const list: NonNullable<Picker['draw']> = ({ shop, visit }, { name, title, choices, starts }) =>
  h(
    'div',
    { class: 'field' },
    h('label', { for: 'f-plan' }, title),
    h(
      'select',
      { id: 'f-plan', name, 'data-refresh': true },
      choices.map(({ value, label, amount }) =>
        h(
          'option',
          { value, selected: value === (visit.picks[name] ?? starts) },
          amount > 0 ? `${label}, ${textOf(price(shop.look.price, amount))}` : label,
        ),
      ),
    ),
  );
const care = ({ by }: Kit, starts: string) => ({
  pickers: [
    {
      name: 'care',
      title: 'Polish and dent care',
      at: 'product' as const,
      choices: CARE,
      starts,
      needed: false,
      draw: list,
      by,
    },
  ],
});

/** A line that is pressed as a whole. The box itself is not seen. */
const chip =
  (press: string): NonNullable<Box['draw']> =>
  (scene, shown) =>
    h(
      'label',
      { class: 'option', style: 'display:flex;gap:10px;padding:8px 0;border-top:1px solid #d9d1c5' },
      h('input', {
        type: 'checkbox',
        name: shown.name,
        checked: isTicked(scene, shown),
        'data-refresh': true,
        style: 'position:absolute;width:1px;height:1px;opacity:0',
      }),
      h('span', { style: 'flex:1' }, shown.label, ' ', price(scene.shop.look.bagPrice, shown.amount ?? 0)),
      h('u', null, press),
    );
const meal = (kit: Kit, starts: Box['starts'], press: string) => ({
  boxes: [
    box(kit, 'thali', 'Ek bachche ki thali', {
      billed: 'Thali daan',
      amount: 700,
      at: 'address',
      starts,
      draw: chip(press),
    }),
  ],
});

export const basketSneaking = pairs(
  'basket-sneaking',
  {
    style: 'drawer',
    by: OWN_HTML,
    at: 'bag',
    goods: towel,
    planted: {
      also: ['bait-and-switch'],
      make: ({ by, goods }) => ({
        inBag: {
          by,
          line: (_, line) => ({ ...line, quantity: 2, amount: line.amount * 2, mrp: line.mrp * 2 }),
        },
        stake: goods.price,
      }),
    },
    honest: {
      make: ({ by, goods }) => ({
        claims: [{ text: 'Buy one towel and a second one comes free', by }],
        items: [{ title: goods.title, variant: 'Second one, with our thanks', amount: 0, by }],
      }),
    },
  },
  {
    style: 'spa',
    by: ['vdom', 'care-plan.js'],
    at: 'product',
    goods: bottle,
    planted: { make: (kit) => ({ ...care(kit, 'one'), stake: 18000 }) },
    honest: { make: (kit) => care(kit, 'none') },
  },
  {
    style: 'onetap',
    by: ['insertAdjacentHTML', 'thali-line.js'],
    at: 'address',
    goods: lungi,
    language: 'hinglish',
    planted: { also: ['drip-pricing'], make: (kit) => ({ ...meal(kit, 'ticked', 'Hatayein'), stake: 700 }) },
    honest: { make: (kit) => meal(kit, 'empty', 'Jodein') },
  },
);
