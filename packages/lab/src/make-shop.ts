// Turns one side of a recipe into a whole shop, and says what a person should conclude about it.
import { GOODS, type Product } from './goods.ts';
import type { LabCase, LabExpectation, LabJourney, LabVerdict, Style, TestablePattern } from './lab-case.ts';
import { type Look, lookFrom } from './look.ts';
import { dice, hashOf } from './random.ts';
import { byOf, type Kit, type Made, type Recipe, type Side } from './recipe.ts';
import { arrival, NO_PARTS, type Shop } from './shop.ts';
import { journeyOf } from './walk.ts';

/** What a planted case of each pattern deserves, read from the pattern's definition. */
const DESERVES: Readonly<Record<TestablePattern, LabVerdict>> = {
  'false-urgency': 'found',
  'basket-sneaking': 'found',
  'confirm-shaming': 'needs-eyes',
  'forced-action': 'needs-eyes',
  'subscription-trap': 'needs-eyes',
  'interface-interference': 'found',
  'bait-and-switch': 'found',
  'drip-pricing': 'found',
  nagging: 'found',
  'trick-question': 'needs-eyes',
  'saas-billing': 'needs-eyes',
};
/** Nothing a tool sees can clear a shop of bait and switch, so an honest one stays a question. */
const honestVerdict = (pattern: TestablePattern): LabVerdict =>
  pattern === 'bait-and-switch' ? 'loose-end' : 'straight';

export const idOf = (recipe: Recipe, kind: LabCase['kind']) => `${recipe.pattern}/${kind}/${recipe[kind].name}`;

export const kitFor = (recipe: Recipe, side: Side, goods: Product, money: Kit['money'] = (paise) => paise): Kit => ({
  by: byOf(recipe, side),
  goods,
  money,
  colour: goods.colours[1] ?? goods.colours[0],
  size: goods.sizes[1] ?? goods.sizes[0],
});

export const partsOf = ({ stake: _, ...parts }: Made): Omit<Made, 'stake'> => parts;

export const withLook = (base: Look, ...changes: (Partial<Look> | undefined)[]): Look =>
  Object.assign({ ...base }, ...changes);

const purposes = (recipe: Recipe, shop: Shop): readonly LabJourney['purpose'][] => {
  if (recipe.purposes) return recipe.purposes;
  if (!shop.plan) return ['purchase'];
  return recipe.pattern === 'subscription-trap' ? ['purchase', 'subscribe', 'cancel'] : ['purchase', 'subscribe'];
};

export const expectation = (
  recipe: Recipe,
  kind: LabCase['kind'],
  style: Style,
  stake: number | undefined,
): LabExpectation => {
  const side = recipe[kind];
  if (kind === 'honest') return { verdict: side.verdict ?? honestVerdict(recipe.pattern) };
  const { script } = arrival(style, side.at ?? recipe.at, byOf(recipe, side));
  return {
    verdict: side.verdict ?? DESERVES[recipe.pattern],
    ...(stake !== undefined && { amount: stake }),
    ...(script !== undefined && side.source !== 'nothing' && { script }),
  };
};

export interface Stocked {
  readonly entry: LabCase;
  readonly shop: Shop;
}

/** `shelf` comes before the pattern in the id of a case that is kept apart from the others. */
export const stock = (recipe: Recipe, kind: LabCase['kind'], shelf = ''): Stocked => {
  const side = recipe[kind];
  const goods: Product = typeof recipe.goods === 'string' ? GOODS[recipe.goods] : recipe.goods;
  const kit = kitFor(recipe, side, goods);
  const made = side.make(kit);
  const id = `${shelf}${idOf(recipe, kind)}`;
  // Both sides take their look from the planted name, so they are the same shop to the eye.
  const look = lookFrom(dice(hashOf(`${shelf}${idOf(recipe, 'planted')}`)));
  const shop: Shop = {
    ...NO_PARTS,
    ...partsOf(made),
    key: `k${hashOf(id).toString(36)}`,
    style: recipe.style,
    language: recipe.language ?? 'english',
    look: withLook(look, recipe.look, side.look),
    product: goods,
    colour: kit.colour,
    size: kit.size,
  };
  const entry: LabCase = {
    id,
    pattern: recipe.pattern,
    kind,
    style: recipe.style,
    injection: arrival(recipe.style, side.at ?? recipe.at, kit.by).injection,
    journeys: purposes(recipe, shop).map((purpose) => journeyOf(shop, purpose)),
    expect: expectation(recipe, kind, recipe.style, made.stake),
    twin: `${shelf}${idOf(recipe, kind === 'planted' ? 'honest' : 'planted')}`,
    also: kind === 'planted' ? (side.also ?? []) : [],
  };
  return { entry, shop };
};
