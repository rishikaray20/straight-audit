// Draws the cord beside a list that is already laid out: it passes each entry where that entry is.
import { render } from 'preact';
import { CordDrawing } from '../parts/cord-drawing.tsx';
import { wantsLessMotion } from '../parts/motion.ts';
import { CordEnd } from '../report/cord-end.tsx';
import { mix } from '../thread/geometry.ts';
import { lyingCord } from '../thread/ply.ts';
import { CORD, cordDown, type Tie } from './cord-down.ts';

const END_ROOM = 30;
const LAYERS = lyingCord(CORD.weight);

interface Place extends Omit<Tie, 'grown'> {
  readonly key: string;
}

const kindOf = (kind: string | undefined): Tie['kind'] => (kind === 'knot' || kind === 'loop' ? kind : 'none');

/** Reads where each entry ended up. An entry says with `data-level` where the cord lies beside it. */
const readPlaces = (host: HTMLElement): Place[] => {
  const top = host.getBoundingClientRect().top;
  return [...host.querySelectorAll<HTMLElement>('[data-level]')].map((entry) => {
    const box = entry.getBoundingClientRect();
    return {
      key: entry.dataset.key ?? '',
      kind: kindOf(entry.dataset.tie),
      level: Number(entry.dataset.level),
      y: box.top - top + Math.min(box.height / 2, 20),
    };
  });
};

const DOWN = Math.PI / 2;

/** From above the host, or from inside it when that piece has fallen. */
const drawCord = (sheet: SVGElement, ties: readonly Tie[], { clientHeight, dataset }: HTMLElement) => {
  const isFallen = dataset.piece === 'fallen';
  const path = cordDown(ties, {
    from: isFallen ? END_ROOM : -20,
    to: clientHeight - END_ROOM,
    start: Number(dataset.start ?? 0),
  });
  const [start] = path;
  const end = path.at(-1);
  render(
    <>
      <CordDrawing path={path} weight={CORD.weight} layers={LAYERS} />
      {isFallen && start && <CordEnd end={start} weight={CORD.weight} turn={-DOWN} />}
      {end && <CordEnd end={end} weight={CORD.weight} turn={DOWN} />}
    </>,
    sheet,
  );
};

/** Where every entry was when it was last drawn, so that a new price can push the cord from there. */
const hung = new WeakMap<Element, ReadonlyMap<string, number>>();
const TYING_MS = 460;
/** Goes a little too far and comes back, as a cord under tension does. */
const settle = (share: number) => 1 - Math.cos(share * Math.PI * 1.5) * (1 - share) ** 2;

const at = (places: readonly Place[], known: ReadonlyMap<string, number> | undefined, share: number): Tie[] =>
  places.map(({ key, ...place }) => {
    const before = known?.get(key);
    const isNew = known !== undefined && before === undefined;
    const from = before ?? (known ? (places[places.findIndex((other) => other.key === key) - 1]?.level ?? 0) : null);
    return {
      ...place,
      grown: isNew ? Math.min(1, share * 1.4) : 1,
      level: from === null ? place.level : mix(from, place.level, settle(share)),
    };
  });

/** Draws now and on every change of size, and moves the cord from where it was. Returns how to stop. */
export const hangCord = (host: HTMLElement): (() => void) => {
  const sheet = host.querySelector<SVGElement>('.hang-cord');
  if (!sheet) return () => {};
  const known = hung.get(host);
  hung.set(host, new Map(readPlaces(host).map(({ key, level }) => [key, level])));
  let frame = 0;
  let start: number | null = null;
  let share = known && !wantsLessMotion() ? 0 : 1;
  const draw = () => drawCord(sheet, at(readPlaces(host), known, share), host);
  const step = (now: number) => {
    start ??= now;
    share = Math.min(1, (now - start) / TYING_MS);
    draw();
    if (share < 1) frame = requestAnimationFrame(step);
  };
  draw();
  host.parentElement?.scrollTo({ top: host.scrollHeight });
  if (share < 1) frame = requestAnimationFrame(step);
  const sizes = new ResizeObserver(draw);
  sizes.observe(host);
  return () => {
    sizes.disconnect();
    cancelAnimationFrame(frame);
  };
};
