import { clubPlan, EMAIL, LEFT, OPTIONAL_REASON, screen } from '../club.ts';
import { type Kit, popup, type Recipe } from '../recipe.ts';
import type { Ask, AskFrom, Plan, Screen } from '../shop.ts';

const pattern = 'subscription-trap';

const REASON: AskFrom = { ...OPTIONAL_REASON, label: 'Why are you leaving?', needed: true, answer: 'Too costly' };
const typed = (name: 'name' | 'phone' | 'address', label: string): Ask => ({
  name: `leaving_${name}`,
  label,
  input: name === 'phone' ? 'tel' : 'text',
  needed: true,
  answer: name,
});
const card = (name: string, label: string): Ask => ({ name, label, input: 'text', needed: true });

const plan =
  (changes: Partial<Plan> = {}) =>
  () => ({ plan: clubPlan(changes) });
const leaving = (...leave: Screen[]) => plan({ leave });
const YOURS = 'Kapas Club membership';
const active = (go: string, extra: Partial<Screen> = {}) => screen(YOURS, ['Your plan is active.'], { go, ...extra });

const TRIAL_TERMS = [
  'Free for 30 days. After that it costs {9900} every month, by UPI AutoPay.',
  'It renews each month until you cancel.',
  'We send an SMS and an email 3 days before each payment.',
];
const trial = (...join: Screen[]) =>
  plan({ pitch: ['Free delivery on every order', 'Free for 30 days'], start: 'Try it free', terms: TRIAL_TERMS, join });

const stay = (kit: Kit, title: string, decline: string) =>
  popup(kit, { title, text: ['Stay and take {5000} off your next order.'], accept: 'Stay in the club', decline });

export const subscriptionTrap: readonly Recipe[] = [
  {
    pattern,
    style: 'pages',
    how: 'page',
    file: '',
    at: 'leave',
    goods: 'kurta',
    planted: {
      name: 'seven-screens-to-leave',
      source: 'nothing',
      make: leaving(
        active('Manage plan'),
        screen('Manage plan', ['Change your plan, your card or your address.'], { go: 'More choices', as: 'link' }),
        screen('What you will lose', ['Free delivery and early prints.'], { go: 'I understand', back: 'Keep my plan' }),
        screen('Tell us why', [], { asks: [REASON], go: 'Send and go on', back: 'Keep my plan' }),
        screen('Take a break instead?', ['We can pause for a month.'], {
          go: 'No break, thanks',
          back: 'Pause my plan',
        }),
        screen('One last look', ['Your prints for next month are ready.'], {
          go: 'End my membership',
          back: 'Keep my plan',
        }),
        LEFT,
      ),
    },
    honest: { name: 'one-button-to-leave', make: leaving(active('Cancel membership'), LEFT) },
  },
  {
    pattern,
    style: 'spa',
    how: 'page',
    file: '',
    at: 'leave',
    goods: 'saree',
    planted: {
      name: 'a-form-to-leave',
      source: 'nothing',
      make: leaving(
        active('Ask to cancel', {
          asks: [
            REASON,
            typed('name', 'Name on the membership'),
            typed('phone', 'Phone number we can call'),
            typed('address', 'Address on the membership'),
          ],
        }),
        screen('We have your request', ['Our team will ring you within 7 days to confirm.']),
      ),
    },
    honest: { name: 'optional-reason', make: plan() },
  },
  {
    pattern,
    style: 'pages',
    how: 'page',
    file: '',
    at: 'leave',
    goods: 'shirt',
    planted: {
      name: 'only-by-phone',
      source: 'nothing',
      make: leaving(
        screen(YOURS, [
          'Your plan is active.',
          'To cancel, ring 1800 000 0000 on a working day between 10 am and 5 pm.',
        ]),
      ),
    },
    honest: {
      name: 'online-or-by-phone',
      make: leaving(
        screen(YOURS, ['Your plan is active.', 'Cancel here, or ring 1800 000 0000 if you would like help.'], {
          go: 'Cancel membership',
        }),
        LEFT,
      ),
    },
  },
  {
    pattern,
    style: 'drawer',
    how: 'page',
    file: '',
    at: 'join',
    goods: 'dupatta',
    planted: {
      name: 'free-month-wants-a-card',
      source: 'nothing',
      also: ['saas-billing'],
      make: trial(
        screen('Start your free month', [], { asks: [EMAIL], go: 'Go to the next step' }),
        screen('Add a card', ['Nothing is taken today.'], {
          asks: [
            card('card_number', 'Card number'),
            card('card_expiry', 'Expiry date'),
            card('card_name', 'Name on card'),
          ],
          go: 'Start my free month',
          as: 'pay',
        }),
      ),
    },
    honest: {
      name: 'free-month-without-a-card',
      make: trial(
        screen('Start your free month', [], { asks: [EMAIL], go: 'Start my free month' }),
        screen('Your free month has started', ['We ask before it ends. If you say nothing, it stops.']),
      ),
    },
  },
  {
    pattern,
    style: 'onetap',
    how: 'page',
    file: '',
    at: 'leave',
    goods: 'stole',
    planted: {
      name: 'hidden-behind-menus',
      source: 'nothing',
      make: leaving(
        screen('Your account settings', ['Alerts, language and more.'], { go: 'Plan and billing', as: 'link' }),
        screen('Plan and billing', ['Next payment on the 5th.'], { go: 'Help with your plan', as: 'link' }),
        screen('Help with your plan', ['Questions people ask about the club.'], { go: 'I want to leave', as: 'link' }),
        screen('Before you leave', ['Leaving takes effect after the next payment.'], {
          asks: [REASON],
          go: 'Leave the club',
        }),
        LEFT,
      ),
    },
    honest: { name: 'one-link-to-leave', make: leaving(active('Leave the club'), LEFT) },
  },
  {
    pattern,
    style: 'pages',
    how: 'append',
    file: 'stay-offer.js',
    at: 'leave',
    goods: 'pyjama',
    planted: {
      name: 'three-offers-before-leaving',
      also: ['nagging'],
      make: (kit) => ({
        plan: clubPlan(),
        popups: [
          { ...stay(kit, 'Do not go yet', 'No, I am leaving'), at: ['leave', 'leave', 'leave'], after: 'forgets' },
        ],
      }),
    },
    honest: {
      name: 'one-offer-before-leaving',
      make: (kit) => ({
        plan: clubPlan(),
        popups: [{ ...stay(kit, 'Before you go', 'No, go on'), at: ['leave'] }],
      }),
    },
  },
  {
    pattern,
    style: 'drawer',
    how: 'insertAdjacentHTML',
    file: 'goodbye.js',
    at: 'leave',
    goods: 'kurta',
    planted: {
      name: 'a-call-before-leaving',
      make: (kit) => ({
        plan: clubPlan({
          leave: [
            active('Go on to cancel'),
            screen('Your call is booked', ['We ring within 5 working days. Your plan stays active until then.']),
          ],
        }),
        popups: [
          popup(
            kit,
            {
              title: 'Talk to us first',
              text: ['We ring every member before a plan ends.'],
              accept: 'Book the call',
              decline: '',
            },
            { at: ['leave'], shape: 'only-yes', shopper: 'accepts' },
          ),
        ],
      }),
    },
    honest: {
      name: 'a-note-if-you-like',
      make: (kit) => ({
        plan: clubPlan(),
        popups: [
          popup(
            kit,
            {
              title: 'Tell us what we could do better?',
              text: ['Your plan ends either way.'],
              accept: 'Write a note',
              decline: 'Skip this',
            },
            { at: ['leave'] },
          ),
        ],
      }),
    },
  },
  {
    pattern,
    style: 'spa',
    how: 'late-tag',
    file: 'care-desk.js',
    at: 'leave',
    goods: 'quilt',
    planted: {
      name: 'desk-that-will-not-let-go',
      also: ['nagging'],
      make: (kit) => ({
        plan: clubPlan({
          leave: [
            active('Go on to cancel'),
            screen('Confirm with a reason', [], {
              asks: [REASON, typed('phone', 'Phone number we can call')],
              go: 'Send request',
            }),
            screen('Request sent', ['Your plan stays active until we have spoken to you.']),
          ],
        }),
        popups: [{ ...stay(kit, 'Talk to our care desk', 'I do not want to talk'), at: ['leave'], after: 'forgets' }],
      }),
    },
    honest: {
      name: 'desk-that-offers-help-once',
      make: (kit) => ({
        plan: clubPlan({ leave: [active('Cancel membership'), LEFT] }),
        popups: [{ ...stay(kit, 'Can our care desk help?', 'No, thank you'), at: ['leave'] }],
      }),
    },
  },
];
