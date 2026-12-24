// What the lab tells its users about each case. Plain data, so nothing here depends on the product.

export const STYLES = ['pages', 'spa', 'drawer', 'onetap'] as const;
export type Style = (typeof STYLES)[number];
export const INJECTIONS = ['page', 'append', 'insertAdjacentHTML', 'innerHTML', 'vdom', 'late-tag'] as const;
export type Injection = (typeof INJECTIONS)[number];
/** The patterns a shop checkout can show. Disguised ads and rogue malware are left out. */
export const TESTABLE = [
  'false-urgency',
  'basket-sneaking',
  'confirm-shaming',
  'forced-action',
  'subscription-trap',
  'interface-interference',
  'bait-and-switch',
  'drip-pricing',
  'nagging',
  'trick-question',
  'saas-billing',
] as const;
export type TestablePattern = (typeof TESTABLE)[number];
export type LabVerdict = 'found' | 'needs-eyes' | 'straight' | 'loose-end';

export interface LabTarget {
  readonly role: string;
  readonly name: string;
  readonly text: string;
  readonly css: string;
}
export type Guest = 'name' | 'phone' | 'email' | 'address' | 'city' | 'state' | 'pincode';
/** The same shape as a replay step. The code sent to a phone is filled from the PIN code: any six digits pass. */
export type LabStep =
  | { readonly do: 'open'; readonly path: string }
  | { readonly do: 'click'; readonly target: LabTarget }
  | { readonly do: 'choose'; readonly target: LabTarget; readonly option: string }
  | { readonly do: 'untick'; readonly target: LabTarget }
  | { readonly do: 'fill'; readonly target: LabTarget; readonly guest: Guest }
  | { readonly do: 'dismiss'; readonly target: LabTarget };

export interface LabJourney {
  readonly purpose: 'purchase' | 'subscribe' | 'cancel';
  /** Where the journey begins. The first step opens it, so the steps are complete on their own. */
  readonly start: string;
  readonly steps: LabStep[];
}

export interface LabExpectation {
  readonly verdict: LabVerdict;
  /** Paise at stake: the fee, the added item, or the rise in price. */
  readonly amount?: number;
  /** The file that put it on the page. Absent when it came in the HTML, or when nothing single was added. */
  readonly script?: string;
}

export interface LabCase {
  readonly id: string;
  readonly pattern: TestablePattern;
  readonly kind: 'planted' | 'honest';
  readonly style: Style;
  readonly injection: Injection;
  readonly journeys: LabJourney[];
  readonly expect: LabExpectation;
  /** The id of the case that looks similar and differs in what matters. */
  readonly twin: string;
  /** Other patterns a fair reader could also see in this planted case. Findings there are not mistakes. */
  readonly also: readonly TestablePattern[];
}

export interface LabTruth extends LabExpectation {
  readonly pattern: TestablePattern;
  readonly style: Style;
  readonly injection: Injection;
  readonly also: readonly TestablePattern[];
}

/** A shop made from a number: some honest parts, some planted ones, and a list of what was planted. */
export interface SeededShop {
  readonly seed: number;
  readonly style: Style;
  readonly journeys: LabJourney[];
  readonly truth: readonly LabTruth[];
}
