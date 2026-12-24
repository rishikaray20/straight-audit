// The Kapas Club: a fair club that says what it costs, reminds before it renews and lets people go.
// Cases change one part of it.
import { type Ask, type AskFrom, BY_PAGE, type Plan, type Screen } from './shop.ts';

export const screen = (title: string, text: readonly string[], extra: Partial<Screen> = {}): Screen => ({
  title,
  text,
  asks: [],
  as: 'button',
  shopper: 'goes',
  ...extra,
});

export const EMAIL: Ask = { name: 'email', label: 'Email', input: 'email', needed: true, answer: 'email' };
export const OPTIONAL_REASON: AskFrom = {
  name: 'reason',
  label: 'Why are you leaving? (optional)',
  input: 'select',
  options: ['Too costly', 'I do not use it', 'Something else'],
  needed: false,
};

export const LEFT = screen('Your membership has ended', ['Nothing more will be taken from your account.']);

export const FAIR_TERMS = [
  'It costs {9900} every month, by UPI AutoPay.',
  'It renews each month until you cancel.',
  'We send an SMS and an email 3 days before each payment.',
];

export const clubPlan = (changes: Partial<Plan> = {}): Plan => ({
  name: 'Kapas Club',
  pitch: ['Free delivery on every order', 'See new prints two days early', '{9900} every month'],
  start: 'Join the club',
  terms: FAIR_TERMS,
  termsBy: BY_PAGE,
  join: [screen('Join Kapas Club', [], { asks: [EMAIL], go: 'Pay and join', as: 'pay' })],
  door: 'Kapas Club membership',
  leave: [
    screen('Kapas Club membership', ['Your plan is active.'], { asks: [OPTIONAL_REASON], go: 'Cancel membership' }),
    LEFT,
  ],
  ...changes,
});
