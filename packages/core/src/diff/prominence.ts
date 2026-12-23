import type { Change, Control, Dossier, Observation } from '../contract/index.ts';
import { plain } from '../ledger/words.ts';
import { firstOf, observationsOf } from './journeys.ts';

/** A smaller change than this many points is a matter of fonts and wrapping. */
const LEAST_CHANGE = 10;

interface Standing {
  readonly percent: number;
  readonly text: string;
  readonly ref: string;
}

const share = (part: number, whole: number) => (whole > 0 ? part / whole : 1);

/** How the refusal compares with the acceptance on its weakest measure: area, letter size or contrast. */
const standing = (decline: Control, accept: Control): number => {
  const area = share(decline.rect.w * decline.rect.h, accept.rect.w * accept.rect.h);
  const weakest = Math.min(area, share(decline.fontPx, accept.fontPx), share(decline.contrast, accept.contrast));
  return Math.round(weakest * 100);
};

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
        return [key, { percent: standing(decline, accept), text: decline.text, ref: ref(decline.id) }] as const;
      }),
    ),
  );

/** Refusals that stand out more or less beside the same acceptance than they did before. */
export const prominenceChanges = (before: Dossier, after: Dossier): Change[] => {
  const then = standingsOf(before);
  return [...standingsOf(after)].flatMap(([key, { percent, text, ref }]): Change[] => {
    const known = then.get(key);
    if (!known || Math.abs(known.percent - percent) < LEAST_CHANGE) return [];
    const change = { before: known.percent, after: percent, unit: 'percent' as const };
    const refs = { beforeRef: known.ref, afterRef: ref };
    return [
      { kind: 'prominence-changed', pattern: 'interface-interference', label: text, breaks: false, ...change, ...refs },
    ];
  });
};
