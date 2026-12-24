// What a drawn thread needs to know: the price at each step, and what was found there.
import type { Assessment, Dossier, Finding, Ledger, Paise, PatternId, Stage } from '@straight-audit/core';
import { culprit, inLine, say, sayOrigin } from '@straight-audit/core/copy';
import { observationAt, placeRef } from './refs.ts';

export interface JourneyMark {
  /** The finding this mark stands for. */
  readonly id: string;
  readonly strength: Finding['strength'];
  readonly amount: Paise | null;
  /** Often words from the page: render as text. */
  readonly label: string;
  readonly by: string;
}
export interface JourneyStop {
  readonly at: string;
  readonly stage: Stage;
  readonly total: Paise | null;
  readonly marks: readonly JourneyMark[];
}

/** What was found comes before what a person has to judge, and a larger amount before a smaller one. */
export const importance = ({ strength, amount }: JourneyMark) =>
  (strength === 'found' ? 1e15 : 0) + Math.abs(amount ?? 0);

export const patternName = (pattern: PatternId) => say(`pattern.${pattern}`);

const AMOUNTS: readonly string[] = ['amount', 'remainder'];
const amountOf = ({ measures }: Finding): Paise | null => {
  const found = measures.find(({ name, unit }) => unit === 'paise' && AMOUNTS.includes(name));
  return found ? (found.value as Paise) : null;
};

const toMark = (finding: Finding): JourneyMark => {
  const { id, strength, pattern, words, origin } = finding;
  const label = inLine(words.label ?? patternName(pattern));
  return { id, strength, amount: amountOf(finding), label, by: sayOrigin(origin) };
};

const totalAt = (ledger: Ledger | null, at: string): Paise | null =>
  ledger?.steps.find(({ observation }) => observation === at)?.readings[0]?.total ?? null;

/** Looks at the same step in a row are one stop: the last price seen there, and everything found there. */
const join = (stops: readonly JourneyStop[]): JourneyStop[] => {
  const joined: JourneyStop[] = [];
  for (const stop of stops) {
    const before = joined.at(-1);
    if (before?.stage !== stop.stage) joined.push(stop);
    else
      joined[joined.length - 1] = {
        ...stop,
        total: stop.total ?? before.total,
        marks: [...before.marks, ...stop.marks],
      };
  }
  return joined;
};

/** The purchase as stops along a thread. Other journeys have no bill to follow. */
export const journeyStops = (dossier: Dossier, { findings, ledger }: Assessment): JourneyStop[] =>
  join(
    (dossier.purchase?.observations ?? []).map(({ id, stage, offer }) => ({
      at: id,
      stage,
      total: totalAt(ledger, id) ?? offer?.price ?? null,
      marks: findings
        .filter(({ at }) => placeRef(at).purpose === 'purchase' && observationAt(dossier, at)?.id === id)
        .map(toMark),
    })),
  );

/** How far each stop lies from the first price, in pixels, a higher price being a larger number. */
export const climbOf = (totals: readonly (Paise | null)[], reach: number): number[] => {
  const PIXELS_A_HUNDREDTH = 8;
  const first = totals.find((total) => total !== null) ?? 0;
  let last = 0;
  const shares = totals.map((total) => {
    if (total !== null && first > 0) last = (total - first) / first;
    return last;
  });
  const most = Math.max(...shares.map(Math.abs), 0);
  const scale = most > 0 ? Math.min(PIXELS_A_HUNDREDTH * 100, reach / most) : 0;
  return shares.map((share) => share * scale);
};

export interface PriceStory {
  readonly last: Paise | null;
  readonly first: Paise | null;
  /** Null when either end was never shown, zero when nothing was added. */
  readonly added: Paise | null;
  /** How many scripts put all of it there. Zero when any part of it came another way or is unexplained. */
  readonly scripts: number;
}

const scriptsBehind = ({ components }: Ledger, added: number): number => {
  const late = components.filter(({ advertised, chosen }) => !advertised && !chosen);
  const names = late.map(({ origin }) => culprit(origin));
  const known = late.reduce((sum, { amount }, index) => sum + (names[index] === null ? 0 : amount), 0);
  return known === added ? new Set(names.filter((name) => name !== null)).size : 0;
};

export const priceStory = (ledger: Ledger | null): PriceStory => {
  const { first = null, last = null } = ledger ?? {};
  if (!ledger || first === null || last === null) return { first, last, added: null, scripts: 0 };
  const added = Math.max(0, last - first) as Paise;
  return { first, last, added, scripts: added > 0 ? scriptsBehind(ledger, added) : 0 };
};

export interface Levels {
  /** Where the first price lies, then each stop, all from zero up to the room there is. */
  readonly start: number;
  readonly levels: readonly number[];
}

/** The same climb for a narrow place, moved over so that a price that falls stays in the picture. */
export const levelsWithin = (totals: readonly (Paise | null)[], room: number): Levels => {
  const climbs = climbOf(totals, room);
  const lowest = Math.min(0, ...climbs);
  const spread = Math.max(0, ...climbs) - lowest;
  const share = spread > room ? room / spread : 1;
  return { start: -lowest * share, levels: climbs.map((climb) => (climb - lowest) * share) };
};
