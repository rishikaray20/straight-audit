import type { Paise } from './journey.ts';
import type { PatternId } from './patterns.ts';

export const CHANGES = [
  'new-fee',
  'new-item',
  'amount-changed',
  'deadline-moved',
  'prominence-changed',
  'new-finding',
  'resolved',
] as const;

export interface Change {
  readonly kind: (typeof CHANGES)[number];
  readonly pattern: PatternId;
  readonly label: string;
  /** Only a change that brings a new Found may fail a pull request. */
  readonly breaks: boolean;
  readonly before?: Paise | number;
  readonly after?: Paise | number;
  readonly unit?: 'paise' | 'percent' | 'ms';
  readonly beforeRef?: string;
  readonly afterRef?: string;
}
