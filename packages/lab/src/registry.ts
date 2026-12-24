// Every shop the lab can open, by the first part of its address.
import type { LabCase } from './lab-case.ts';
import { type Stocked, stock } from './make-shop.ts';
import { RECIPES } from './recipes/all.ts';
import { grow } from './seeded.ts';
import type { Shop } from './shop.ts';

export const STOCKED: readonly Stocked[] = RECIPES.flatMap((recipe) => [
  stock(recipe, 'planted'),
  stock(recipe, 'honest'),
]);
export const CASES: readonly LabCase[] = STOCKED.map(({ entry }) => entry);

const byKey = new Map(STOCKED.map(({ shop }) => [shop.key, shop]));
const byId = new Map(STOCKED.map(({ entry, shop }) => [entry.id, shop]));

export const shopOf = (id: string): Shop => {
  const shop = byId.get(id);
  if (!shop) throw new Error(`No such case: ${id}`);
  return shop;
};

/** The shop at the plain address, for a first look. */
const FRONT: Shop = { ...shopOf('drip-pricing/planted/platform-fee-at-payment'), key: '' };

export const findShop = (pathname: string): { shop: Shop; rest: string } => {
  const [, key = '', ...rest] = pathname.split('/');
  const seed = /^s(\d{1,9})$/.exec(key)?.[1];
  const shop = seed === undefined ? byKey.get(key) : grow(Number(seed)).shop;
  return shop ? { shop, rest: rest.join('/') } : { shop: FRONT, rest: [key, ...rest].join('/') };
};
