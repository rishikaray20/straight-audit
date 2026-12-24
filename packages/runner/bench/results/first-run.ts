// The first full run is kept for good. Later numbers can only be read beside it, because the rules that changed
// after it were changed by people who had seen it.
export const FIRST_RUN = {
  date: '2026-12-24',
  cases: 184,
  right: 131,
  /** Planted cases that came out as Straight. */
  calledStraight: 21,
  /** Changed because of the same shop before this run, so this is not a run of untouched rules. */
  fixedBefore: [
    'a drawer that starts with its close button was taken for a pop-up',
    'a rise in a bill that nobody could read was passed over',
  ],
} as const;
