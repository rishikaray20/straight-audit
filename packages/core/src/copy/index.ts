import type { Change, Finding, Measure, Origin, Paise } from '../contract/index.ts';
import { formatRupees } from '../money/format.ts';
import { type CopyKey, en } from './en.ts';
import { inLine } from './in-line.ts';

export type { CopyKey };
export { en, inLine };
export type Deck = Partial<Record<CopyKey, string>>;
type Values = Readonly<Record<string, string | number>>;

export const isCopyKey = (key: string): key is CopyKey => Object.hasOwn(en, key);

/** Fills one string. Values are plain text: whoever renders the result must never treat it as markup. */
export const say = (key: CopyKey, values: Values = {}, deck: Deck = en): string =>
  (deck[key] ?? en[key]).replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.hasOwn(values, name) ? inLine(String(values[name])) : whole,
  );

const two = (value: number) => String(Math.floor(value)).padStart(2, '0');

export const showDuration = (ms: number): string => {
  const seconds = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(seconds / 3600);
  const rest = `${two((seconds % 3600) / 60)}:${two(seconds % 60)}`;
  return hours > 0 ? `${two(hours)}:${rest}` : rest;
};

export const showMeasure = ({ unit, value }: Pick<Measure, 'unit' | 'value'>): string => {
  if (unit === 'paise') return formatRupees(value as Paise);
  if (unit === 'percent') return `${value}%`;
  if (unit === 'ratio') return `${value.toFixed(1)} to 1`;
  if (unit === 'ms') return showDuration(value);
  if (unit === 'px') return `${value} px`;
  return String(value);
};

const valuesOf = (finding: Finding): Values => ({
  ...finding.words,
  ...Object.fromEntries(finding.measures.map((measure) => [measure.name, showMeasure(measure)])),
});

const sayAny = (key: string, values: Values, deck?: Deck) => (isCopyKey(key) ? say(key, values, deck) : key);

export const sayFinding = (finding: Finding, deck?: Deck): string => sayAny(finding.say, valuesOf(finding), deck);
export const sayCheck = (finding: Finding, deck?: Deck): string => sayAny(finding.check, valuesOf(finding), deck);

const shown = (value: number | undefined, unit: Change['unit']): string | null => {
  if (value === undefined) return null;
  return unit ? showMeasure({ unit, value }) : String(value);
};

/** A difference between two packs. Without its numbers it has a sentence of its own, so that no gap is printed. */
export const sayChange = ({ kind, label, before, after, unit }: Change, deck?: Deck): string => {
  const from = shown(before, unit);
  const to = shown(after, unit);
  const isTold = to !== null && (from !== null || !/^(?:amount|prominence)-changed$/.test(kind));
  const bare = `change.${kind}.bare`;
  const key = !isTold && isCopyKey(bare) ? bare : (`change.${kind}` as const);
  return say(key, { label, before: from ?? '', after: to ?? '' }, deck);
};

/** Names the first file that is not a library. When all are libraries, the first is still the honest answer. */
export const culprit = (origin: Origin): string | null =>
  origin.from === 'script' ? ((origin.chain.find((script) => !script.library) ?? origin.chain[0])?.name ?? null) : null;

export const sayOrigin = (origin: Origin, deck?: Deck): string => {
  if (origin.from === 'page') return say('origin.page', {}, deck);
  const script = culprit(origin);
  if (origin.from === 'unknown') return say(`origin.unknown.${origin.why}`, {}, deck);
  return script ? say('origin.script', { script }, deck) : say('origin.unknown.no-stack', {}, deck);
};
