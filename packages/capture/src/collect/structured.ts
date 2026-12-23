// Reads the price a shop gives to search engines. It is checked against the visible price and never
// replaces it. The text comes from the page, so it can be broken, huge or deeply nested.
import { type Paise, parsePrice } from '@straight-audit/core';
import { attributeOf, textContentOf } from '../page/dom.ts';
import { clean } from '../page/text.ts';
import type { Page } from '../page/walk.ts';

export interface StructuredOffer {
  readonly name?: string;
  readonly price?: Paise;
  readonly inStock?: boolean;
}

const LONGEST = 200_000;
const MOST_NODES = 2_000;

type Json = Readonly<Record<string, unknown>>;
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null;

const parse = (text: string): unknown => {
  try {
    return text.length > LONGEST ? null : JSON.parse(text);
  } catch {
    return null;
  }
};

const isA = (value: Json, type: string) => [value['@type']].flat().includes(type);

/** Breadth first, with a limit, so a hostile file cannot keep the page waiting. */
const findProduct = (root: unknown): Json | undefined => {
  const queue: unknown[] = [root];
  for (let seen = 0; seen < queue.length && seen < MOST_NODES; seen += 1) {
    const value = queue[seen];
    if (!isObject(value)) continue;
    if (isA(value, 'Product')) return value;
    queue.push(...Object.values(value).slice(0, 100));
  }
  return undefined;
};

const priceIn = (offer: Json): Paise | undefined => {
  const currency = offer.priceCurrency;
  const price = offer.price ?? offer.lowPrice;
  if (currency !== undefined && currency !== 'INR') return undefined;
  if (typeof price !== 'number' && typeof price !== 'string') return undefined;
  const amount = parsePrice(`\u20b9${price}`);
  return amount !== null && Number.isSafeInteger(amount) && amount >= 0 ? amount : undefined;
};

const offerIn = (product: Json): Json => {
  const [first] = [product.offers].flat();
  return isObject(first) ? first : {};
};

export const readStructured = ({ spots }: Page): StructuredOffer => {
  for (const { element } of spots.data) {
    if (!/ld\+json/i.test(attributeOf(element, 'type') ?? '')) continue;
    const product = findProduct(parse(textContentOf(element) ?? ''));
    if (!product) continue;
    const offer = offerIn(product);
    const price = priceIn(offer);
    const stock = typeof offer.availability === 'string' ? offer.availability : undefined;
    return {
      ...(typeof product.name === 'string' && { name: clean(product.name) }),
      ...(price !== undefined && { price }),
      ...(stock !== undefined && { inStock: !/OutOfStock|SoldOut|Discontinued/i.test(stock) }),
    };
  }
  return {};
};
