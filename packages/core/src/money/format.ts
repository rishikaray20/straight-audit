import type { Paise } from '../contract/index.ts';

/** Groups digits the Indian way: 1,29,900. */
const group = (rupees: string) => rupees.replace(/(\d)(?=(\d\d)+\d$)/g, '$1,');

export const formatRupees = (amount: Paise): string => {
  const digits = String(Math.abs(amount)).padStart(3, '0');
  const rupees = group(digits.slice(0, -2));
  const paisePart = digits.slice(-2);
  return `${amount < 0 ? '-' : ''}\u20b9${rupees}${paisePart === '00' ? '' : `.${paisePart}`}`;
};
