import type { Evidence } from '../contract/index.ts';
import { type Draft, defineDetector, quote, WHOLE_PURCHASE } from './define.ts';
import { measure } from './measures.ts';
import { extrasOf, type Sneaked } from './reading/add-ons.ts';
import { allReadBefore } from './reading/places.ts';

const toDraft = (evidence: Evidence, { label, refs, at, origin, ticked }: Sneaked): Draft => ({
  // Something already in the bag before the recording saw it may have been put there by the shopper.
  strength: ticked || allReadBefore(evidence, at) ? 'found' : 'needs-eyes',
  say: ticked ? 'finding.sneak.ticked' : 'finding.sneak.item',
  check: ticked ? 'finding.sneak.ticked.check' : 'finding.sneak.item.check',
  words: { label: quote(label) },
  measures: [measure(evidence, 'amount', 'amount', [refs[0]])],
  records: [...refs],
  at,
  origin,
});

export const basketSneaking = defineDetector({
  pattern: 'basket-sneaking',
  requires: [...WHOLE_PURCHASE, 'totals-read', 'controls-read'],
  look: (evidence) => extrasOf(evidence).sneaked.map((thing) => toDraft(evidence, thing)),
});
