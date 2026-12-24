// The live demo: which step the practice shop is at, what was seen there, and what the audit says.
import { computed, type ReadonlySignal, signal } from '@preact/signals';
import type { Assessment, Dossier, Journey, Observation } from '@straight-audit/core';
import type { LookInput } from './live.ts';
import { type Story, tellStory } from './story.ts';

export const STEPS = ['product', 'bag', 'address', 'payment'] as const;
export type Step = (typeof STEPS)[number];
export const LAST: Step = 'payment';

/** What the demo needs from the shop in the frame. */
export interface Shop {
  readonly look: (input: LookInput) => Observation;
  /** Presses the shop's own button, as a shopper would. */
  readonly press: () => void;
  readonly show: (step: Step) => void;
  readonly step: () => Step;
  readonly restart: () => void;
}
export type Assess = (dossier: Dossier) => Assessment;
export interface DemoParts {
  /** What the audit says, or null while it is still being fetched. The shop works either way. */
  readonly assess: (dossier: Dossier) => Assessment | null;
  readonly now: () => Date;
  readonly wait: (ms: number) => Promise<void>;
}
export interface Demo {
  readonly step: ReadonlySignal<Step>;
  /** Index of the last step that was looked at, or -1 before the shop has opened. */
  readonly furthest: ReadonlySignal<number>;
  readonly pulled: ReadonlySignal<boolean>;
  readonly running: ReadonlySignal<boolean>;
  readonly assessment: ReadonlySignal<Assessment | null>;
  readonly story: ReadonlySignal<Story | null>;
  readonly opened: (shop: Shop) => void;
  /** The shop has drawn a step, or changed the one it shows. */
  readonly stepped: () => void;
  readonly goTo: (step: Step) => unknown;
  readonly shopForMe: () => Promise<void>;
  /** Does what is left of the journey at once. */
  readonly finish: () => unknown;
  readonly pull: () => void;
  readonly again: () => void;
}

const BETWEEN_STEPS_MS = 950;
const LAST_INDEX = STEPS.length - 1;

const toJourney = (observations: readonly Observation[], at: Date): Journey | null => {
  const [first] = observations;
  if (!first) return null;
  const done = observations.length > LAST_INDEX;
  return {
    schema: 1,
    id: 'j-demo',
    purpose: 'purchase',
    site: first.site,
    startedAt: first.at,
    finished: done ? { at: at.toISOString(), observations: observations.length } : null,
    observations: [...observations],
    timerReadings: [],
  };
};

/** What was seen in the shop so far, and everything that is worked out from it. */
const createRecord = ({ assess, now }: DemoParts) => {
  const seen = signal<readonly Observation[]>([]);
  const journey = computed(() => toJourney(seen.value, now()));
  const assessment = computed(() => (journey.value ? assess({ purchase: journey.value, answers: [] }) : null));
  return {
    furthest: computed(() => seen.value.length - 1),
    assessment,
    story: computed(() => (journey.value && assessment.value ? tellStory(journey.value, assessment.value) : null)),
    add: (shop: Shop, seq: number) => {
      const looked = shop.look({ seq, host: 'demo', visit: 'v1', at: now().toISOString() });
      seen.value = [...seen.value.slice(0, seq), looked];
    },
    clear: () => {
      seen.value = [];
    },
  };
};

/** Moves through the shop as a shopper would: back to a step that was seen, or on by pressing its button. */
const walkTo = (shop: Shop, wanted: Step, furthest: ReadonlySignal<number>) => {
  const target = STEPS.indexOf(wanted);
  shop.show(STEPS[Math.min(target, furthest.value)] ?? 'product');
  for (let left = target - furthest.value; left > 0; left--) shop.press();
};

export const createDemo = (parts: DemoParts): Demo => {
  let shop: Shop | null = null;
  const step = signal<Step>('product');
  const pulled = signal(false);
  const running = signal(false);
  const { add, clear, ...record } = createRecord(parts);
  const { furthest } = record;

  const stepped = () => {
    if (!shop) return;
    step.value = shop.step();
    const seq = STEPS.indexOf(step.value);
    // Going back shows an old step again. Only a new step, or a change to the newest one, is recorded.
    if (seq >= furthest.value) add(shop, seq);
  };
  const goTo = (wanted: Step) => shop && walkTo(shop, wanted, furthest);
  const shopForMe = async () => {
    if (running.value) return;
    running.value = true;
    for (const next of STEPS.slice(furthest.value + 1)) {
      if (STEPS.indexOf(next) > furthest.value) goTo(next);
      await parts.wait(BETWEEN_STEPS_MS);
    }
    running.value = false;
  };
  const opened = (next: Shop) => {
    shop = next;
    clear();
    pulled.value = false;
    stepped();
  };
  return {
    ...record,
    ...{ step, pulled, running, opened, stepped, goTo, shopForMe },
    finish: () => furthest.value < LAST_INDEX && goTo(LAST),
    pull: () => {
      if (furthest.value === LAST_INDEX) pulled.value = true;
    },
    again: () => shop?.restart(),
  };
};
