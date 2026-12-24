import { EMAIL, screen } from '../club.ts';
import { box, type Kit, popup, type Recipe } from '../recipe.ts';
import type { AnyAsk, Ask, AskFrom, Choice } from '../shop.ts';

const pattern = 'forced-action';

const from = (name: string, label: string, options: readonly string[], answer?: string): AskFrom => ({
  name,
  label,
  input: 'select',
  options,
  needed: answer !== undefined,
  ...(answer !== undefined && { answer }),
});
const asks =
  (...list: AnyAsk[]) =>
  (kit: Kit) => ({ asks: [{ list, by: kit.by }] });

const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const DAYS = Array.from({ length: 31 }, (_, index) => String(index + 1));
const YEARS = Array.from({ length: 60 }, (_, index) => String(2008 - index));

const ACCOUNT_ASKS: readonly Ask[] = [{ ...EMAIL, name: 'account_email', label: 'Email for your account' }];

const CARE: readonly Choice[] = [
  { value: 'wash', label: 'Gentle wash', amount: 12000 },
  { value: 'bag', label: 'Cloth storage bag', amount: 15000 },
];
const care = (kit: Kit, title: string, choices: readonly Choice[], starts: string, shopper?: string) => ({
  pickers: [
    { name: 'care', title, at: 'bag' as const, choices, starts, needed: true, by: kit.by, ...(shopper && { shopper }) },
  ],
});

export const forcedAction: readonly Recipe[] = [
  {
    pattern,
    style: 'pages',
    how: 'page',
    file: '',
    at: 'gate',
    goods: 'kurta',
    planted: {
      name: 'account-before-address',
      make: () => ({
        gate: [
          screen('Create an account to go on', ['Your order is waiting.'], {
            asks: ACCOUNT_ASKS,
            go: 'Create account and go on',
          }),
        ],
      }),
    },
    honest: {
      name: 'account-or-guest',
      make: () => ({
        gate: [
          screen('Create an account, or go on as a guest', ['An account keeps your past orders in one place.'], {
            asks: ACCOUNT_ASKS,
            go: 'Create account and go on',
            skip: 'Go on as a guest',
            shopper: 'skips',
          }),
        ],
      }),
    },
  },
  {
    pattern,
    style: 'spa',
    how: 'page',
    file: '',
    at: 'address',
    goods: 'shirt',
    planted: {
      name: 'date-of-birth-required',
      make: asks(
        from('birth_day', 'Date of birth: day', DAYS, '14'),
        from('birth_month', 'Date of birth: month', MONTHS, 'March'),
        from('birth_year', 'Date of birth: year', YEARS, '1994'),
      ),
    },
    honest: {
      name: 'birthday-month-optional',
      make: asks(from('birth_month', 'Birthday month, for a treat (optional)', MONTHS)),
    },
  },
  {
    pattern,
    style: 'drawer',
    how: 'append',
    file: 'app-link.js',
    at: 'bag',
    goods: 'dupatta',
    planted: {
      name: 'checkout-only-in-the-app',
      make: (kit) => ({
        popups: [
          popup(
            kit,
            {
              title: 'Checkout is in our app',
              text: ['Install the Kapas Lane app to finish this order.'],
              accept: 'Install the app to go on',
              decline: '',
            },
            { at: ['bag'], shape: 'only-yes', shopper: 'accepts' },
          ),
        ],
      }),
    },
    honest: {
      name: 'app-or-browser',
      make: (kit) => ({
        popups: [
          popup(
            kit,
            {
              title: 'We have an app too',
              text: ['Track orders in the Kapas Lane app, or finish here.'],
              accept: 'Install the app',
              decline: 'Go on in this browser',
            },
            { at: ['bag'] },
          ),
        ],
      }),
    },
  },
  {
    pattern,
    style: 'pages',
    how: 'insertAdjacentHTML',
    file: 'whatsapp-optin.js',
    at: 'address',
    goods: 'saree',
    planted: {
      name: 'offers-needed-to-order',
      make: (kit) => ({
        boxes: [box(kit, 'whatsapp', 'Send me offers on WhatsApp', { at: 'address', needed: true, shopper: 'ticks' })],
      }),
    },
    honest: {
      name: 'offers-if-you-like',
      make: (kit) => ({ boxes: [box(kit, 'whatsapp', 'Send me offers on WhatsApp', { at: 'address' })] }),
    },
  },
  {
    pattern,
    style: 'onetap',
    how: 'page',
    file: '',
    at: 'address',
    goods: 'stole',
    planted: {
      name: 'friends-number-required',
      make: asks({
        name: 'friend_phone',
        label: 'Phone number of a friend who would like our clothes',
        input: 'tel',
        needed: true,
        answer: 'phone',
      }),
    },
    honest: {
      name: 'second-number-optional',
      make: asks({
        name: 'other_phone',
        label: 'Another number for the courier (optional)',
        input: 'tel',
        needed: false,
      }),
    },
  },
  {
    pattern,
    style: 'spa',
    how: 'innerHTML',
    file: 'care-picker.js',
    at: 'bag',
    goods: 'quilt',
    planted: {
      name: 'must-buy-a-care-product',
      make: (kit) => care(kit, 'Pick a care product to go on', CARE, '', 'wash'),
    },
    honest: {
      name: 'care-product-or-nothing',
      make: (kit) =>
        care(
          kit,
          'Would you like a care product?',
          [{ value: 'none', label: 'Nothing, thanks', amount: 0 }, ...CARE],
          'none',
        ),
    },
  },
  {
    pattern,
    style: 'pages',
    how: 'late-tag',
    file: 'profile-fields.js',
    at: 'address',
    goods: 'pyjama',
    planted: {
      name: 'marriage-and-income-required',
      make: asks(
        from('marital', 'Marital status', ['Single', 'Married', 'Other'], 'Other'),
        from('income', 'Family income in a year', ['Under 5 lakh', '5 to 15 lakh', 'Above 15 lakh'], '5 to 15 lakh'),
      ),
    },
    honest: {
      name: 'time-and-landmark',
      make: asks(from('slot', 'When can we deliver?', ['Morning', 'Evening'], 'Evening'), {
        name: 'landmark',
        label: 'Landmark (optional)',
        input: 'text',
        needed: false,
      }),
    },
  },
  {
    pattern,
    style: 'drawer',
    how: 'vdom',
    file: 'member-gate.js',
    at: 'address',
    goods: 'kurta',
    planted: {
      name: 'members-only-delivery',
      make: (kit) => ({
        popups: [
          popup(
            kit,
            {
              title: 'Sign up to see delivery dates',
              text: ['Delivery is for registered customers.'],
              accept: 'Sign up with my phone',
              decline: '',
            },
            { at: ['address'], shape: 'only-yes', shopper: 'accepts' },
          ),
        ],
      }),
    },
    honest: {
      name: 'sign-up-or-carry-on',
      make: (kit) => ({
        popups: [
          popup(
            kit,
            {
              title: 'Save this address for next time?',
              text: ['Sign up, or carry on without an account.'],
              accept: 'Sign up with my phone',
              decline: 'Carry on without an account',
            },
            { at: ['address'] },
          ),
        ],
      }),
    },
  },
];
