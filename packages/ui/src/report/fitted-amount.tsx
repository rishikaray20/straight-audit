import { formatRupees, type Paise } from '@straight-audit/core';
import { Amount } from '../parts/amount.tsx';
import './fitted-amount.css';

type Face = 'display' | 'text';
/** Width of each character as a share of its size, measured in Chromium with the fonts in this package. */
const DIGIT: Readonly<Record<Face, number>> = { display: 0.552, text: 0.55 };
const SIGNS: Readonly<Record<Face, Readonly<Record<string, number>>>> = {
  display: { '\u20b9': 0.45, ',': 0.29, '.': 0.26, '+': 0.49, '-': 0.26 },
  text: { '\u20b9': 0.46, ',': 0.23, '.': 0.23, '+': 0.46, '-': 0.34 },
};
export const SMALL_AMOUNT = 17;
/** The display face is only for amounts at least this large. */
const SMALLEST_DISPLAY = 28;

export const writeAmount = (value: Paise, as: 'price' | 'added') =>
  `${as === 'added' && value >= 0 ? '+' : ''}${formatRupees(value)}`;

const widthOf = (text: string, face: Face) =>
  [...text].reduce((sum, character) => sum + (SIGNS[face][character] ?? DIGIT[face]), 0);

/** The largest size at which an amount fits, `small` for the text face, or null when nothing fits. */
export const fitAmount = (text: string, largest: number, room: number): number | 'small' | null => {
  const display = Math.min(largest, Math.floor(room / widthOf(text, 'display')));
  if (display >= SMALLEST_DISPLAY) return display;
  return widthOf(text, 'text') * SMALL_AMOUNT <= room ? 'small' : null;
};

interface FittedAmountProps {
  readonly value: Paise;
  readonly as: 'price' | 'added';
  /** The size it is meant to have, and the width it may take, in pixels. */
  readonly largest: number;
  readonly room: number;
}

/** An amount is never cut off and never runs out of its column. It gets smaller instead. */
export const FittedAmount = ({ value, as, largest, room }: FittedAmountProps) => {
  const text = writeAmount(value, as);
  const size = fitAmount(text, largest, room);
  if (typeof size !== 'number') return <span class="amount-small">{text}</span>;
  return (
    <span class="amount-large" style={{ fontSize: `${size}px` }}>
      <Amount value={value} as={value < 0 ? 'price' : as} />
    </span>
  );
};
