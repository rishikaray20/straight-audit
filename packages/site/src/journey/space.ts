// Where the thread goes on the first page when there is room for it to run across.
import type { AcrossSpace, ViewSize } from '@straight-audit/ui';

/** Room kept to the right of the cord for its frayed end. */
const FRAYED = 40;
const FIRST_STOP = 112;
const AFTER_LAST_STOP = 158;
const BASE_SHARE = 0.545;

export const homeSpace = ({ width, height }: ViewSize): AcrossSpace => {
  const to = width - FRAYED;
  const between = (to - FIRST_STOP - AFTER_LAST_STOP) / 3;
  return {
    base: Math.round(height * BASE_SHARE),
    stops: [0, 1, 2, 3].map((stop) => FIRST_STOP + stop * between),
    to,
    reach: 110,
    weight: 9,
    knotRadius: 31,
    slipsFrom: 48,
    slipSize: 240,
  };
};
