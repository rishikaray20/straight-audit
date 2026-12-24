// Sorts lines into bills. A bill is the lines that share a container with a total. Lines of the bag that
// stand elsewhere on the page join it, because that is what the total adds up.
import { encloses, parentOf } from '../page/dom.ts';
import type { Entry } from './entries.ts';
import { isBillWord, isTotal } from './words.ts';

export interface Bills {
  /** The group of each entry. Entries outside every bill are left out. */
  readonly groupOf: ReadonlyMap<Entry, string>;
}

const LEVELS = 10;
/** Each line is held against every total. A page with more of them than this has no bill that anyone could read. */
export const MOST_TOTALS = 40;

const runOf = ({ prices, words }: Entry) => (prices[0] ?? words[0])?.run;
const nodeOf = (entry: Entry): Node => runOf(entry)?.node ?? entry.box;
const placeOf = (entry: Entry): number => runOf(entry)?.index ?? 0;

/** An element holds a stretch of the text. If any other line is in it, the one just before or just after is. */
const neighboursOf = (entry: Entry, others: readonly Entry[]): Entry[] => {
  const own = placeOf(entry);
  let before: Entry | undefined;
  let after: Entry | undefined;
  for (const other of others) {
    if (other === entry) continue;
    if (placeOf(other) <= own) before = before && placeOf(before) > placeOf(other) ? before : other;
    else after = after && placeOf(after) <= placeOf(other) ? after : other;
  }
  return [before, after].filter((other) => other !== undefined);
};

/** The nearest element that also holds another line. */
export const sharedWith = (entry: Entry, others: readonly Entry[]): Element | null => {
  const near = neighboursOf(entry, others).map(nodeOf);
  let box: Element | null = entry.box;
  for (let up = 0; box && up < LEVELS; up += 1) {
    const around = box;
    if (near.some((node) => encloses(around, node))) return around;
    box = parentOf(box);
  }
  return null;
};

interface Group {
  readonly base: Element;
  readonly totals: Entry[];
}

/** A second total far from any line of its own, such as a sticky bar, must not swallow the real bill. */
const groupTotals = (totals: readonly Entry[], candidates: readonly Entry[]): Group[] => {
  const groups: Group[] = [];
  const bases = totals.map((entry) => ({ entry, base: sharedWith(entry, candidates) ?? entry.box }));
  for (const { entry, base } of bases) {
    const same = groups.find((group) => group.base === base);
    const swallows = bases.some((other) => other.base !== base && encloses(base, other.base));
    if (same && !swallows) same.totals.push(entry);
    else groups.push({ base: swallows ? entry.box : base, totals: [entry] });
  }
  return groups;
};

/** A bill in an open drawer adds up what the drawer holds, and nothing on the page under it. */
const inReach = (entry: Entry, groups: readonly Group[], { drawerAround }: Sorting): Group[] =>
  groups.filter(({ base }) => {
    const drawer = drawerAround(base);
    return !drawer || encloses(drawer, entry.box);
  });

/** The bill reached first when climbing from a line. */
const nearestGroup = (entry: Entry, groups: readonly Group[]): Group | undefined => {
  for (let box: Element | null = entry.box; box; box = parentOf(box)) {
    const around = box;
    const reached = groups.filter(({ base }) => encloses(around, base));
    if (reached.length > 0) return reached[0];
  }
  return undefined;
};

export interface Sorting {
  /** Lines of the bag, with a quantity or a way to remove them. */
  readonly isBagLine: (entry: Entry) => boolean;
  /** Whether an offer with a box to tick is ticked. Undefined for lines without a box. */
  readonly isTaken: (entry: Entry) => boolean | undefined;
  /** Prices in a header, a product card or a pop-up never belong to a bill. */
  readonly isElsewhere: (entry: Entry) => boolean;
  /** The drawer or box laid over the page that holds an element, if one does. */
  readonly drawerAround: (box: Element) => Element | undefined;
}

const costsTheSame = (one: Entry, other: Entry) => one.prices[0]?.amount === other.prices[0]?.amount;

const nameGroup = (index: number) => (index === 0 ? 'bill' : `bill-${index + 1}`);

export const sortBills = (entries: readonly Entry[], sorting: Sorting): Bills => {
  const candidates = entries.filter((entry) => !sorting.isElsewhere(entry) && sorting.isTaken(entry) !== false);
  const totals = candidates.filter(({ label, prices }) => prices.length > 0 && isTotal(label)).slice(0, MOST_TOTALS);
  const groups = groupTotals(totals, candidates);
  const members = new Map<Group, Entry[]>(groups.map((group) => [group, [...group.totals]]));
  for (const entry of candidates) {
    if (totals.includes(entry)) continue;
    const inside = groups.find(({ base }) => encloses(base, nodeOf(entry)));
    const joins = sorting.isBagLine(entry) || isBillWord(entry.label);
    const group = inside ?? (joins ? nearestGroup(entry, inReach(entry, groups, sorting)) : undefined);
    if (group) members.get(group)?.push(entry);
  }
  // A ticked offer is paid for. When the bill has no line for it, its own line stands in.
  for (const entry of candidates.filter((one) => sorting.isTaken(one) && !totals.includes(one))) {
    const group = nearestGroup(entry, inReach(entry, groups, sorting));
    const lines = (group && members.get(group)) ?? [];
    if (!lines.includes(entry) && !lines.some((line) => !totals.includes(line) && costsTheSame(line, entry)))
      lines.push(entry);
  }
  // The bill with the most lines comes first, so a sticky total beside it never takes its name.
  const ranked = [...members.values()].sort((left, right) => right.length - left.length);
  return { groupOf: new Map(ranked.flatMap((group, index) => group.map((entry) => [entry, nameGroup(index)]))) };
};
