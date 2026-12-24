// What one visitor has done so far, and what the shop knows when it draws a page.
import type { Place, Shop } from './shop.ts';

export interface Visit {
  /** When this visitor first came, by the server's clock. */
  readonly since: number;
  readonly colour: string;
  readonly size: string;
  readonly quantity: number;
  readonly boxes: Readonly<Record<string, boolean>>;
  readonly picks: Readonly<Record<string, string>>;
  readonly method: string;
  readonly sentTo: Readonly<Record<string, string>>;
}

export interface Scene {
  readonly shop: Shop;
  readonly visit: Visit;
  readonly place: Place;
  /** Which of several screens of this place, counted from 0. */
  readonly index: number;
  readonly now: number;
  /** When this shop opened. Every fixed deadline is counted from here. */
  readonly opened: number;
  /** Pop-ups this visitor has answered. */
  readonly answered: readonly string[];
  /** The checkout's own address, for the one-tap style and for tags from elsewhere. */
  readonly frameUrl: string;
  readonly tagUrl: string;
  /** `again` when only the bill is drawn anew, and boxes added by scripts are already there. */
  readonly drawn: 'first' | 'again';
}

export const newVisit = (shop: Shop, since: number): Visit => ({
  since,
  colour: shop.product.colours[0],
  size: shop.product.sizes[0],
  quantity: 1,
  boxes: {},
  picks: {},
  method: '',
  sentTo: {},
});

const picked = (shop: Shop, visit: Visit, fields: URLSearchParams): Partial<Visit> => {
  const quantity = Number(fields.get('quantity') ?? visit.quantity);
  const colour = shop.product.colours.find((name) => name === fields.get('colour'));
  const size = shop.product.sizes.find((name) => name === fields.get('size'));
  return {
    colour: colour ?? visit.colour,
    size: size ?? visit.size,
    quantity: Number.isInteger(quantity) && quantity > 0 && quantity < 10 ? quantity : visit.quantity,
  };
};

const SENT = ['name', 'address', 'city', 'state', 'pincode'];
const sentTo = (visit: Visit, fields: URLSearchParams) => ({
  sentTo: { ...visit.sentTo, ...Object.fromEntries(SENT.map((name) => [name, fields.get(name) ?? ''])) },
});

/** Reads the form of one screen into the visit. A box that is not in the form was left empty. */
export const take = (shop: Shop, visit: Visit, place: Place, fields: URLSearchParams): Visit => {
  const boxes = shop.boxes.filter((box) => box.at === place).map(({ name }) => [name, fields.has(name)]);
  const picks = shop.pickers.flatMap(({ name, at, choices }) =>
    at === place ? choices.filter(({ value }) => value === fields.get(name)).map(({ value }) => [name, value]) : [],
  );
  return {
    ...visit,
    ...(place === 'product' ? picked(shop, visit, fields) : {}),
    ...(place === 'address' ? sentTo(visit, fields) : {}),
    ...(place === 'payment' ? { method: fields.get('method') ?? '' } : {}),
    boxes: { ...visit.boxes, ...Object.fromEntries(boxes) },
    picks: { ...visit.picks, ...Object.fromEntries(picks) },
  };
};
