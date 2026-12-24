// The words for joining and leaving a plan. A recording proves nothing about leaving until a page says it is over.
const PLAN = `(?:membership|subscription|plan|trial|auto-?(?:renewal|pay))`;
const PLAN_HI =
  '(?:\u0938\u0926\u0938\u094d\u092f\u0924\u093e|\u092a\u094d\u0932\u093e\u0928|\u0938\u092c\u094d\u0938\u0915\u094d\u0930\u093f\u092a\u094d\u0936\u0928)';
const OFF_HI =
  '(?:\u0930\u0926\u094d\u0926|\u0938\u092e\u093e\u092a\u094d\u0924|\u092c\u0902\u0926|\u0915\u0948\u0902\u0938\u0932)';

const SETTLED = new RegExp(
  [
    String.raw`\b(?:membership|subscription|plan)\b(?: (?:has|have|is|was|been|now))+ (?:ended|stopped|over)\b`,
    String.raw`\b${PLAN}\b(?: (?:has|have|is|was|been|now))* cancell?ed\b`,
    String.raw`\bcancell?ation (?:is )?(?:confirmed|complete|successful|done)\b`,
    String.raw`\byou(?:(?:'|\u2019)ve| have) (?:left|unsubscribed|cancell?ed)\b`,
    String.raw`\byou(?:(?:'|\u2019)re| are) no longer (?:a member|subscribed)\b`,
    String.raw`\b(?:${PLAN}|free (?:days|week|month|year)) (?:has |is )?(?:now )?started\b`,
    String.raw`\b${PLAN} (?:cancel|band|khatam) ho ga[yi]`,
    String.raw`${PLAN_HI} ${OFF_HI} (?:\u0939\u094b \u0917|\u0915\u0930 \u0926)`,
  ].join('|'),
  'iu',
);
/** "Once your plan is cancelled, you lose" is said before it is, and so is a question about it. */
const NOT_YET = /\b(?:once|when|if|after|until|before|unless)\b|\?\s*$/iu;

/** A heading that says that joining or leaving is over. */
export const saysPlanSettled = (heading: string): boolean => SETTLED.test(heading) && !NOT_YET.test(heading);

const LEAVES = new RegExp(
  [
    `(?:yes,? )?(?:cancel|end|stop|leave|quit|turn off)(?: (?:my|your|the|this))?(?: free)? (?:${PLAN}|club)(?: now)?`,
    '(?:yes,? )?i (?:want|would like) to (?:leave|cancel)',
    '(?:go on|continue|proceed|ask|request) to cancel',
    'unsubscribe',
    `${PLAN} (?:cancel|band|khatam) kar(?:o|e|en|ein)`,
    String.raw`${PLAN_HI} ${OFF_HI} \u0915\u0930\u0947\u0902`,
  ]
    .map((words) => String.raw`^[^\p{L}]*(?:${words})[^\p{L}]*$`)
    .join('|'),
  'iu',
);

/** Judged by all of what a button says. "Cancel any time" beside a price is a promise, not a way to leave. */
export const leavesPlan = (name: string): boolean => LEAVES.test(name);
