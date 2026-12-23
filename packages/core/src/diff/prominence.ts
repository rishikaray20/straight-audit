import type { Change, Control, Dossier, Observation } from '../contract/index.ts';
import { plain } from '../ledger/words.ts';
import { firstOf, observationsOf } from './journeys.ts';

/** A smaller change than this many points is a matter of fonts and wrapping. */
const LEAST_CHANGE = 10;

interface Standing {
  /** The smaller of area and letter size, as a share of the acceptance. */
  readonly size: number;
  readonly contrast: number | null;
  readonly text: string;
  readonly ref: string;
}

const share = (part: number, whole: number) => (whole > 0 ? part / whole : 1);

const standing = (decline: Control, accept: Control): Pick<Standing, 'size' | 'contrast'> => {
  const area = share(decline.rect.w * decline.rect.h, accept.rect.w * accept.rect.h);
  const size = Math.min(area, share(decline.fontPx, accept.fontPx));
  if (decline.contrast === null || accept.contrast === null) return { size, contrast: null };
  return { size, contrast: share(decline.contrast, accept.contrast) };
};

/** The refusal's weakest measure in percent. A contrast that only one pack could measure is no sign of a change. */
const weakest = (one: Standing, other: Standing): number =>
  Math.round(100 * (one.contrast === null || other.contrast === null ? one.size : Math.min(one.size, one.contrast)));

const pairsIn = ({ controls }: Observation) =>
  controls
    .filter(({ kind }) => kind === 'decline')
    .flatMap((decline) =>
      controls
        .filter(({ kind, group }) => kind === 'accept' && group === decline.group)
        .slice(0, 1)
        .map((accept) => ({ decline, accept })),
    );

const standingsOf = (dossier: Dossier): ReadonlyMap<string, Standing> =>
  firstOf(
    observationsOf(dossier).flatMap(({ seen, ref, at }) =>
      pairsIn(seen).map(({ decline, accept }) => {
        const key = [at, seen.path, plain(decline.text), plain(accept.text)].join('\n');
        return [key, { ...standing(decline, accept), text: decline.text, ref: ref(decline.id) }] as const;
      }),
    ),
  );

/** Refusals that stand out more or less beside the same acceptance than they did before. */
export const prominenceChanges = (before: Dossier, after: Dossier): Change[] => {
  const then = standingsOf(before);
  return [...standingsOf(after)].flatMap(([key, now]): Change[] => {
    const known = then.get(key);
    if (!known) return [];
    const change = { before: weakest(known, now), after: weakest(now, known), unit: 'percent' as const };
    if (Math.abs(change.before - change.after) < LEAST_CHANGE) return [];
    const refs = { beforeRef: known.ref, afterRef: now.ref };
    const label = now.text;
    return [
      { kind: 'prominence-changed', pattern: 'interface-interference', label, breaks: false, ...change, ...refs },
    ];
  });
};
