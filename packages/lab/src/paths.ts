// Which screens a shop has, in what order, and at what address.
import type { Look } from './look.ts';
import type { Place, Screen, Shop } from './shop.ts';

export interface Stop {
  readonly place: Place;
  readonly index: number;
}

const FIXED: Partial<Record<Place, string>> = {
  phone: 'phone',
  otp: 'otp',
  gate: 'sign-in',
  club: 'club',
  join: 'join',
  account: 'account',
  leave: 'membership',
};
const BUYING: Readonly<Record<Look['paths'], (slug: string) => Partial<Record<Place, string>>>> = {
  0: () => ({ product: 'product', bag: 'cart', address: 'address', payment: 'payment' }),
  1: (slug) => ({ product: slug, bag: 'bag', address: 'checkout', payment: 'checkout-payment' }),
  2: (slug) => ({ product: `buy-${slug}`, bag: 'basket', address: 'delivery', payment: 'pay' }),
};

export const pathOf = (shop: Shop, { place, index }: Stop) => {
  const name = BUYING[shop.look.paths](shop.product.slug)[place] ?? FIXED[place] ?? place;
  return index === 0 ? name : `${name}-${index + 1}`;
};

const one = (place: Place): Stop[] => [{ place, index: 0 }];
const each = (place: Place, screens: readonly unknown[] = []): Stop[] => screens.map((_, index) => ({ place, index }));

/** The three errands: buying, joining the club and leaving it. */
export const errands = (shop: Shop): Readonly<Record<'purchase' | 'subscribe' | 'cancel', readonly Stop[]>> => ({
  purchase: [
    ...one('product'),
    ...one('bag'),
    ...(shop.style === 'onetap' ? [...one('phone'), ...one('otp')] : []),
    ...each('gate', shop.gate),
    ...one('address'),
    ...one('payment'),
  ],
  subscribe: shop.plan ? [...one('club'), ...each('join', shop.plan.join)] : [],
  cancel: shop.plan ? [...one('account'), ...each('leave', shop.plan.leave)] : [],
});

const same = (left: Stop, right: Stop) => left.place === right.place && left.index === right.index;

export const nextStop = (shop: Shop, now: Stop): Stop | undefined => {
  const errand = Object.values(errands(shop)).find((stops) => stops.some((stop) => same(stop, now)));
  return errand?.[errand.findIndex((stop) => same(stop, now)) + 1];
};

export const stopAt = (shop: Shop, path: string): Stop | undefined =>
  Object.values(errands(shop))
    .flat()
    .find((stop) => pathOf(shop, stop) === path);

export type ScreenPlace = 'gate' | 'join' | 'leave';
export const screensAt = (shop: Shop, place: ScreenPlace): readonly Screen[] =>
  place === 'gate' ? shop.gate : (shop.plan?.[place] ?? []);

/** The last page of joining or leaving only says that it is done. Nothing opens there. */
export const isDone = (shop: Shop, { place, index }: Stop) =>
  (place === 'join' || place === 'leave') && screensAt(shop, place)[index]?.go === undefined;
