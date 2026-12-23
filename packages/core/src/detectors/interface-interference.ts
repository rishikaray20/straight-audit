import type { Control, Evidence } from '../contract/index.ts';
import type { CopyKey } from '../copy/index.ts';
import { type Draft, defineDetector, firstOfEach, quote, WHOLE_PURCHASE } from './define.ts';
import { measure } from './measures.ts';
import { areaOf, contrastsOf, type Pair, pairsIn } from './reading/answers.ts';
import { placesOf } from './reading/places.ts';
import { THRESHOLDS } from './thresholds.ts';

const smallerBy = (small: number, large: number) => Math.round((1 - small / large) * 100);

type Weight = 'found' | 'needs-eyes' | null;

/** "No" is narrower than "Yes, add the cover" on the most honest page. This is the width its words explain. */
const isShortWord = (accept: Control, decline: Control) =>
  decline.rect.w / accept.rect.w >= (decline.text.length / Math.max(1, accept.text.length)) * 0.6;

const sizeGap = ({ accept, decline }: Pair): Weight => {
  const gap = smallerBy(areaOf(decline), areaOf(accept));
  const isLess =
    smallerBy(decline.part.rect.h, accept.part.rect.h) >= THRESHOLDS.heightGap || fontGap({ accept, decline }) !== null;
  if (gap >= THRESHOLDS.areaFound && isLess) return 'found';
  if (gap >= THRESHOLDS.areaAsk && isLess) return 'needs-eyes';
  return gap >= THRESHOLDS.areaFound && !isShortWord(accept.part, decline.part) ? 'needs-eyes' : null;
};

const fontGap = ({ accept, decline }: Pick<Pair, 'accept' | 'decline'>): Weight =>
  smallerBy(decline.part.fontPx, accept.part.fontPx) >= THRESHOLDS.fontGap ? 'needs-eyes' : null;

const contrastGap = (pair: Pair): Weight => {
  const contrasts = contrastsOf(pair);
  if (!contrasts) return null;
  const { accept, decline } = contrasts;
  if (accept < THRESHOLDS.contrastReadable || decline >= THRESHOLDS.contrastReadable) return null;
  return decline < THRESHOLDS.contrastPoor ? 'found' : 'needs-eyes';
};

const viewGap = ({ accept, decline, hasClose }: Pair): Weight => {
  if (!accept.part.inView || decline.part.inView) return null;
  return hasClose ? 'needs-eyes' : 'found';
};

const sentenceFor = (hidden: Weight, size: Weight, contrast: Weight): CopyKey => {
  if (hidden) return 'finding.interference.hidden';
  if (size) return contrast ? 'finding.interference.both' : 'finding.interference.size';
  return contrast ? 'finding.interference.contrast' : 'finding.interference.font';
};

const toDraft = (evidence: Evidence, pair: Pair): Draft[] => {
  const { accept, decline } = pair;
  const [hidden, size, contrast, font] = [viewGap(pair), sizeGap(pair), contrastGap(pair), fontGap(pair)];
  if (!hidden && !size && !contrast && !font) return [];
  const both = [decline.ref, accept.ref];
  return [
    {
      strength: [hidden, size, contrast].includes('found') ? 'found' : 'needs-eyes',
      say: sentenceFor(hidden, size, contrast),
      check: hidden ? 'finding.interference.hidden.check' : 'finding.interference.check',
      words: { accept: quote(accept.part.text), decline: quote(decline.part.text) },
      measures: [
        measure(evidence, 'smaller', 'area-ratio', both),
        ...(font ? [measure(evidence, 'fontSmaller', 'font-ratio', both)] : []),
        ...(contrastsOf(pair)
          ? [
              measure(evidence, 'declineContrast', 'contrast', [decline.ref]),
              measure(evidence, 'acceptContrast', 'contrast', [accept.ref]),
            ]
          : []),
        measure(evidence, 'distance', 'distance', both),
      ],
      records: both,
      at: decline.at,
      origin: decline.part.origin,
    },
  ];
};

export const interfaceInterference = defineDetector({
  pattern: 'interface-interference',
  requires: [...WHOLE_PURCHASE, 'controls-read', 'contrast-measured', 'dialogs-read'],
  look: (evidence) =>
    firstOfEach(
      placesOf(evidence)
        .flatMap(pairsIn)
        .flatMap((pair) => toDraft(evidence, pair)),
      ({ words }) => JSON.stringify([words.accept, words.decline]),
    ),
});
