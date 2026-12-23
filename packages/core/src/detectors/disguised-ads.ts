import { defineDetector } from './define.ts';

/** Who paid for a block is not on the page. The merchant is asked, and silence never counts as an answer. */
export const disguisedAds = defineDetector({
  pattern: 'disguised-ads',
  requires: ['person-needed'],
  question: 'question.disguised-ads',
  look: () => [],
});
