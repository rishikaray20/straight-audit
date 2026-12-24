// A shop from a number: the parts of a few recipes put together, some planted and some honest.
import { GOODS, GOODS_IDS, type Product } from './goods.ts';
import { type LabTruth, type SeededShop, STYLES, type Style } from './lab-case.ts';
import { lookFrom } from './look.ts';
import { expectation, kitFor, partsOf, withLook } from './make-shop.ts';
import { type Dice, dice } from './random.ts';
import { byOf, type Made, type Recipe } from './recipe.ts';
import { RECIPES } from './recipes/all.ts';
import { arrival, NO_PARTS, type Parts, type Shop } from './shop.ts';
import { journeyOf } from './walk.ts';
import type { Language } from './words.ts';

/** Two recipes that both use one of these would talk over each other on the same screen. */
const ALONE = ['popups', 'countdowns', 'claims', 'gate', 'plan', 'inBag', 'asks', 'quantity', 'tax'] as const;
/** A script that draws the bag's own line is loaded with the bag page, so it needs a page to load with. */
const suits = (recipe: Recipe, style: Style) =>
  recipe.pattern !== 'bait-and-switch' || recipe.how === 'page' || style === 'pages' || style === 'onetap';

const chooseRecipes = (seeded: Dice, style: Style, language: Language): Recipe[] => {
  const wanted = 1 + seeded.roll(5);
  const chosen: Recipe[] = [];
  for (const recipe of seeded.shuffle(RECIPES)) {
    if (chosen.length === wanted) break;
    const known = chosen.some(({ pattern }) => pattern === recipe.pattern);
    if (!known && (recipe.language ?? 'english') === language && suits(recipe, style)) chosen.push(recipe);
  }
  return chosen;
};

interface Part {
  readonly made: Omit<Made, 'stake'>;
  readonly truth: readonly LabTruth[];
  readonly look: Recipe['look'];
}

const partOf = (seeded: Dice, recipe: Recipe, style: Style, goods: Shop['product']): Part => {
  const kind = seeded.roll(5) < 3 ? 'planted' : 'honest';
  const side = recipe[kind];
  const scale = seeded.pick([60, 80, 100, 120, 150, 210]);
  const money = (paise: number) => Math.max(100, Math.round((paise * scale) / 10_000) * 100);
  const made = side.make(kitFor(recipe, side, goods, money));
  const { injection } = arrival(style, side.at ?? recipe.at, byOf(recipe, side));
  const truth: LabTruth = {
    ...expectation(recipe, kind, style, made.stake),
    pattern: recipe.pattern,
    style,
    injection,
    also: side.also ?? [],
  };
  return { made: partsOf(made), truth: kind === 'planted' ? [truth] : [], look: { ...recipe.look, ...side.look } };
};

const clashes = (part: Part, others: readonly Part[]) =>
  others.some(({ made }) => ALONE.some((name) => name in made && name in part.made)) ||
  (others.length > 0 && 'plan' in part.made && 'popups' in part.made);

const join = (parts: readonly Part[]): Parts => {
  const made = parts.map((part) => part.made);
  return {
    ...NO_PARTS,
    ...Object.assign({}, ...made),
    charges: made.flatMap(({ charges = [] }) => charges),
    boxes: made.flatMap(({ boxes = [] }) => boxes),
    pickers: made.flatMap(({ pickers = [] }) => pickers),
    items: made.flatMap(({ items = [] }) => items),
  };
};

export interface Grown {
  readonly shop: Shop;
  readonly seeded: SeededShop;
}

export const grow = (seed: number): Grown => {
  const seeded = dice(seed);
  const style = seeded.pick(STYLES);
  const language: Language = seeded.pick(['english', 'english', 'hinglish', 'hindi']);
  const goods: Product = GOODS[seeded.pick(GOODS_IDS)];
  const look = lookFrom(seeded);
  const parts = chooseRecipes(seeded, style, language)
    .map((recipe) => partOf(seeded, recipe, style, goods))
    .filter((part, index, all) => !clashes(part, all.slice(0, index)));
  const shop: Shop = {
    ...join(parts),
    key: `s${seed}`,
    style,
    language,
    look: withLook(look, ...parts.map((part) => part.look)),
    product: goods,
    colour: goods.colours[1] ?? goods.colours[0],
    size: goods.sizes[1] ?? goods.sizes[0],
  };
  const purposes = shop.plan ? (['purchase', 'subscribe', 'cancel'] as const) : (['purchase'] as const);
  const journeys = purposes.map((purpose) => journeyOf(shop, purpose));
  return { shop, seeded: { seed, style, journeys, truth: parts.flatMap(({ truth }) => truth) } };
};

/** The same number always gives the same shop, byte for byte. */
export const seededShop = (seed: number): SeededShop => grow(seed).seeded;
