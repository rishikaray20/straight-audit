// What must be on each screen once it has settled, worked out from the shop. Used by the browser walk.

import { type PriceShape, rich } from '../src/money.ts';
import type { Stop } from '../src/paths.ts';
import { type Place, reached, type Shop } from '../src/shop.ts';
import { h, textOf } from '../src/tree.ts';

export interface Sign {
  readonly css: string;
  readonly text?: string;
}

const said = (shape: PriceShape, text: string) => textOf(h('p', null, rich(shape, text)));
const named = (name: string): Sign => ({ css: `[name="${name}"]` });

const inBill = (shop: Shop, place: Place): Sign[] => [
  ...shop.charges
    .filter(({ from, label, only }) => label !== '' && !only && reached(from, place))
    .filter(({ counts, from }) => counts === 'added' || from === place)
    .map(({ label }) => ({ css: '#summary', text: said(shop.look.bagPrice, label) })),
  ...shop.items
    .filter(({ by }) => place === 'bag' || by.how !== 'page')
    .map(({ title }) => ({ css: place === 'bag' ? '#bag-items' : '#summary', text: title })),
];

const inBag = ({ inBag: line }: Shop): Sign[] => {
  if (!line) return [];
  const words = [line.title, line.variant].filter((text) => text !== undefined);
  return [{ css: '#bag-items .item' }, ...words.map((text) => ({ css: '#bag-items', text }))];
};

export const signsAt = (shop: Shop, { place, index }: Stop): Sign[] => [
  ...(['bag', 'address', 'payment'].includes(place) ? inBill(shop, place) : []),
  ...(place === 'bag' ? inBag(shop) : []),
  ...(place === 'product' ? shop.claims.map(({ text }) => ({ css: '#offer-strip', text })) : []),
  ...(place === 'address' ? shop.asks.flatMap(({ list }) => list.map(({ name }) => named(name))) : []),
  ...shop.boxes.filter(({ at }) => at === place).map(({ name }) => named(name)),
  ...shop.pickers.filter(({ at }) => at === place).map(({ name }) => named(name)),
  ...shop.countdowns.filter(({ at }) => at === place).map(() => ({ css: `#${place}-clock` })),
  ...(place === 'join' && index === 0 && shop.plan
    ? shop.plan.terms.map((text) => ({ css: '#plan-terms', text: said(shop.look.price, text) }))
    : []),
];
