import { type PriceRow, parsePrice } from '@straight-audit/core';
import type { Attribution } from './attribution.ts';

const box = (element: Element) => {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x: Math.round(x), y: Math.round(y), w: Math.round(width), h: Math.round(height) };
};

/** Reads each element marked as a price line: its words, its amount, where it sits and who added it. */
export const readRows = (doc: Document, id: string, attribution: Attribution): PriceRow[] =>
  [...doc.querySelectorAll('[data-row], dl > div, tr')].flatMap((element, index) => {
    const shown = element.lastElementChild?.textContent?.trim() ?? '';
    const amount = parsePrice(shown);
    if (amount === null) return [];
    const label = element.firstElementChild?.textContent?.trim() ?? '';
    const row: PriceRow = {
      id: `${id}.r${index + 1}`,
      label,
      shown,
      amount,
      minus: false,
      struck: false,
      region: 'summary',
      group: 'bill',
      emphasis: 0,
      rect: box(element),
      origin: attribution.originOf(element),
    };
    return [row];
  });
