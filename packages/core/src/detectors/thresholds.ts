/**
 * Where this project draws its lines. The guidelines set no numbers, so each one is a choice, and each is
 * published in docs/LIMITS.md. A share or percentage is a whole number.
 */
export const THRESHOLDS = {
  /** Two loads of one page rarely differ by more than this in network delay. One display step is added to it. */
  timerDelayMs: 5_000,
  /** A sale has to have ended on this many different days to say that it does not end. */
  endedDays: 2,

  /** Rounding to a whole rupee never needs more than this. Beyond it, a "round-off" is a charge. */
  roundOffPaise: 100,

  /** Percent by which the refusal is smaller in area. Below `areaAsk` nothing is said. */
  areaFound: 60,
  areaAsk: 40,
  /** A shorter word makes a narrower button. These show that the button itself was made smaller. */
  heightGap: 25,
  fontGap: 20,
  /** WCAG 2.2 asks for 4.5 to 1 in ordinary text and never less than 3 to 1 in large text. */
  contrastReadable: 4.5,
  contrastPoor: 3,

  /** Showings of one request that was closed in between. */
  naggingFound: 3,
  naggingAsk: 2,

  /** Extra screens or required fields to cancel. One "are you sure" or one "why" is ordinary. */
  extraToCancel: 2,

  /** Share of words two titles must have in common to be close, though not the same. */
  closeTitle: 0.75,

  /** Share of the window, 0 to 100, that unreadable frames may cover before a step counts as unread. */
  frameShare: 10,

  /** Lines of a bag that are followed. A bag with more than this counts as unread. */
  bagLines: 100,

  /** Most findings kept for one pattern, those that were Found first. The contract holds 400 in all. */
  findingsPerPattern: 30,
} as const;
