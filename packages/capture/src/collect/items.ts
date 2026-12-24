// The things in the bag. A line of the bag has a quantity or a way to remove it; on a later step the
// same thing is a line of the bill whose name is not one of the words a bill uses for its other lines.
import { type CartItem, LIST_LIMIT } from '@straight-audit/core';
import { clean, cut } from '../page/text.ts';
import type { Entry } from './entries.ts';
import type { Facts } from './facts.ts';
import { quantityOf, withoutQuantity } from './quantity.ts';
import { splitUnitPrice } from './rows.ts';
import { titleToken } from './titles.ts';
import { variantIn } from './variant.ts';
import { isBillWord } from './words.ts';

const EACH = /\b(?:each|per (?:piece|item|unit|pc)|\/\s*(?:pc|piece|item))\b|\beach\b/iu;

const isItem = (facts: Facts, entry: Entry): boolean => {
  if (entry.prices.length === 0) return false;
  if (facts.isBagLine(entry)) return !isBillWord(entry.label) || entry.words.length > 2;
  return facts.bills().groupOf.has(entry) && !facts.choiceOf(entry) && entry.label !== '' && !isBillWord(entry.label);
};

const pricesOf = (entry: Entry, quantity: number): Pick<CartItem, 'unit' | 'line'> => {
  const { each, line } = splitUnitPrice(entry.prices, quantity);
  if (each && line) return { unit: each.amount, line: line.amount };
  if (!line) return {};
  if (quantity === 1) return { unit: line.amount, line: line.amount };
  return entry.words.some(({ text }) => EACH.test(text)) ? { unit: line.amount } : { line: line.amount };
};

export const readItems = (facts: Facts): CartItem[] => {
  const { reading } = facts;
  return facts
    .entries()
    .filter((entry) => isItem(facts, entry))
    .slice(0, LIST_LIMIT)
    .map((entry, index) => {
      const id = `${reading.id}.i${index + 1}`;
      const title = facts.isBagLine(entry) ? titleToken(facts, entry) : undefined;
      const name = clean(title?.text ?? entry.label);
      const variant = variantIn(entry.words, name);
      const quantity = quantityOf(entry.words, facts.quantityFields(entry)) ?? 1;
      reading.keep(id, entry.card);
      return {
        id,
        title: cut(withoutQuantity(name), 300),
        ...(variant !== '' && { variant: cut(variant, 200) }),
        quantity,
        ...pricesOf(entry, quantity),
        origin: reading.originOf(title?.run.node ?? entry.prices[0]?.run.node ?? entry.box, entry),
      };
    });
};
