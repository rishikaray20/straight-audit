import type { Paise } from '../contract/index.ts';

const PRICE = /(?:\u20b9|\bRs\.?|\bINR)\s*([\d,]+)(?:\.(\d{1,2}))?/i;

/** Reads the first amount in a piece of text, or null when there is none. */
export const parsePrice = (text: string): Paise | null => {
  const match = PRICE.exec(text);
  const rupees = match?.[1]?.replaceAll(',', '');
  if (!rupees) return null;
  return (Number(rupees) * 100 + Number((match?.[2] ?? '').padEnd(2, '0'))) as Paise;
};
