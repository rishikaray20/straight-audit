// Every shop the lab can open, by the first part of its address.
import { HELD_RECIPES } from './heldout/all.ts';
import type { LabCase } from './lab-case.ts';
import { type Stocked, stock } from './make-shop.ts';
import type { Recipe } from './recipe.ts';
import { RECIPES } from './recipes/all.ts';
import { grow } from './seeded.ts';
import type { Shop } from './shop.ts';

const stockAll = (recipes: readonly Recipe[], shelf?: string): Stocked[] =>
  recipes.flatMap((recipe) => [stock(recipe, 'planted', shelf), stock(recipe, 'honest', shelf)]);

export const STOCKED: readonly Stocked[] = stockAll(RECIPES);
export const CASES: readonly LabCase[] = STOCKED.map(({ entry }) => entry);

/** Written apart from the product's rules, and measured apart from the cases above. No seeded shop uses them. */
const HELD: readonly Stocked[] = stockAll(HELD_RECIPES, 'heldout/');
export const HELD_OUT: readonly LabCase[] = HELD.map(({ entry }) => entry);

const OPEN = [...STOCKED, ...HELD];
const byKey = new Map(OPEN.map(({ shop }) => [shop.key, shop]));
const byId = new Map(OPEN.map(({ entry, shop }) => [entry.id, shop]));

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
