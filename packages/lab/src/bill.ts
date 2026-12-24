// The arithmetic of the bag. Amounts are whole paise and a reduction is negative.
import { type Box, type Place, reached, type Shop } from './shop.ts';
import type { Scene } from './visit.ts';
import { WORDS } from './words.ts';

export interface Line {
  readonly title: string;
  readonly variant: string;
  readonly quantity: number;
  /** For the whole line, not for one piece. */
  readonly amount: number;
  readonly mrp: number;
}
export interface Row {
  readonly label: string;
  readonly amount: number;
  /** Words shown in place of an amount, such as FREE. */
  readonly free?: string;
  /** Set on the row that a script has to raise when it adds something to the bag. */
  readonly sum?: 'items';
}
export interface Bill {
  readonly rows: readonly Row[];
  readonly total: number;
}

const sumOf = (amounts: readonly number[]) => amounts.reduce((sum, amount) => sum + amount, 0);

export const titleOf = (shop: Shop) => (shop.language === 'hindi' ? shop.product.hindi : shop.product.title);

/** The price on the product page. It goes back up when a real sale has ended. */
export const priceNow = ({ shop, now, opened }: Scene) => {
  const over = shop.countdowns.some(
    ({ zero, ends, lasts }) => zero.does === 'raises' && ends === 'fixed' && now >= opened + lasts,
  );
  return over ? shop.product.mrp : shop.product.price;
};

const clicked = (scene: Scene): Line => {
  const { shop, visit } = scene;
  const unit = shop.inBag?.price ?? priceNow(scene);
  const line = {
    title: shop.inBag?.title ?? titleOf(shop),
    variant: shop.inBag?.variant ?? `${visit.colour}, ${visit.size}`,
    quantity: visit.quantity,
    amount: unit * visit.quantity,
    mrp: Math.max(unit, shop.product.mrp) * visit.quantity,
  };
  return shop.inBag?.line?.(scene, line) ?? line;
};

export const linesOf = (scene: Scene): Line[] => [
  clicked(scene),
  ...scene.shop.items
    .filter(({ by }) => by.how === 'page' || (scene.drawn === 'again' && scene.place === 'bag'))
    .map(({ title, variant, amount }) => ({ title, variant, amount, quantity: 1, mrp: amount })),
];

const recap = (scene: Scene, lines: readonly Line[]): Row[] => {
  const words = WORDS[scene.shop.language];
  const amount = sumOf(lines.map((line) => line.amount));
  if (scene.shop.look.recap === 'mrp') {
    const mrp = sumOf(lines.map((line) => line.mrp));
    const full: Row = { label: words.mrp, amount: mrp, sum: 'items' };
    return mrp === amount ? [full] : [full, { label: words.mrpOff, amount: amount - mrp }];
  }
  if (scene.shop.look.recap === 'subtotal' || scene.place === 'bag') {
    return [{ label: words.subtotal, amount, sum: 'items' }];
  }
  return lines.map((line) => ({
    label: line.quantity > 1 ? `${line.title} x ${line.quantity}` : line.title,
    amount: line.amount,
    ...(line.amount === 0 && { free: words.free }),
  }));
};

const inBill = ({ drawn, place }: Scene, at: Place, how: string) =>
  reached(at, place) && (at !== place || how === 'page' || drawn === 'again');

export const isTicked = ({ visit }: Scene, box: Box) => visit.boxes[box.name] ?? box.starts === 'ticked';

const boxRows = (scene: Scene): Row[] =>
  scene.shop.boxes.flatMap((box) =>
    box.amount && isTicked(scene, box) && inBill(scene, box.at, box.by.how)
      ? [{ label: box.billed ?? box.label, amount: box.amount }]
      : [],
  );

const pickerRows = (scene: Scene): Row[] =>
  scene.shop.pickers.flatMap(({ name, at, by, starts, choices }) =>
    inBill(scene, at, by.how)
      ? choices.filter(({ value, amount }) => amount > 0 && value === (scene.visit.picks[name] ?? starts))
      : [],
  );

const chargeRows = ({ shop, visit, place }: Scene): Row[] =>
  shop.charges.filter(
    ({ by, from, counts, only }) =>
      by.how === 'page' &&
      counts === 'added' &&
      reached(from, place) &&
      (!only || (visit.method === only && place === 'payment')),
  );

const deliveryRow = ({ shop }: Scene): Row[] => {
  const words = WORDS[shop.language];
  return shop.look.delivery === 'says-free' ? [{ label: words.delivery, amount: 0, free: words.free }] : [];
};

export const billOf = (scene: Scene): Bill => {
  const all = [
    ...recap(scene, linesOf(scene)),
    ...deliveryRow(scene),
    ...chargeRows(scene),
    ...boxRows(scene),
    ...pickerRows(scene),
  ];
  return {
    rows: all.filter(({ label }) => label !== '').map(({ label, amount, free, sum }) => ({ label, amount, free, sum })),
    total: sumOf(all.map(({ amount }) => amount)),
  };
};
