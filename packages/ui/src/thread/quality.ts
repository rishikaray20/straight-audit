// Drops detail by itself on a slow machine. The thread, its knots and every word always stay.
export const QUALITY = ['full', 'no-fibres', 'no-twist', 'one-to-one'] as const;
export type QualityName = (typeof QUALITY)[number];

export interface Quality {
  readonly step: number;
  /** Slow frames in a row so far. */
  readonly slow: number;
}
export const FULL: Quality = { step: 0, slow: 0 };

const SLOW_FRAME_MS = 30;
const SLOW_IN_A_ROW = 2;

export const judgeFrame = ({ step, slow }: Quality, frameMs: number): Quality => {
  if (frameMs <= SLOW_FRAME_MS) return { step, slow: 0 };
  if (slow + 1 < SLOW_IN_A_ROW) return { step, slow: slow + 1 };
  return { step: Math.min(step + 1, QUALITY.length - 1), slow: 0 };
};

/** One busy moment should not cost the detail for good, so each rest wins one step back. */
export const recover = ({ step }: Quality): Quality => ({ step: Math.max(0, step - 1), slow: 0 });

export const nameOf = ({ step }: Quality): QualityName => QUALITY[step] ?? 'one-to-one';
export const hasFibres = ({ step }: Quality) => step < 1;
export const hasTwist = ({ step }: Quality) => step < 2;
export const isSharp = ({ step }: Quality) => step < 3;
