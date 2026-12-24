import { DAY, HOUR, MINUTE } from '../clock.ts';
import { countdown, type Recipe } from '../recipe.ts';

const pattern = 'false-urgency';

export const falseUrgency: readonly Recipe[] = [
  {
    pattern,
    style: 'pages',
    how: 'page',
    file: '',
    at: 'product',
    goods: 'kurta',
    planted: {
      name: 'timer-restarts-on-reload',
      make: (kit) => ({ countdowns: [countdown(kit, 'This price ends in', 15 * MINUTE, { ends: 'load' })] }),
    },
    honest: {
      name: 'sale-ends-once-for-everyone',
      make: (kit) => ({
        countdowns: [
          countdown(kit, 'This price ends in', 2 * DAY + 5 * HOUR, {
            zero: { does: 'raises', text: 'The sale has ended.' },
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
    at: 'product',
    goods: 'saree',
    planted: {
      name: 'timer-restarts-for-each-visitor',
      make: (kit) => ({ countdowns: [countdown(kit, 'Sale ends in', 2 * HOUR, { ends: 'visitor', clock: 'words' })] }),
    },
    honest: {
      name: 'sale-ends-tonight-for-everyone',
      make: (kit) => ({
        countdowns: [
          countdown(kit, 'Sale ends in', 9 * HOUR, {
            clock: 'words',
            zero: { does: 'raises', text: 'The sale is over.' },
          }),
        ],
      }),
    },
  },
  {
    pattern,
    style: 'drawer',
    how: 'append',
    file: 'sale-timer.js',
    at: 'product',
    goods: 'shirt',
    planted: {
      name: 'zero-changes-nothing',
      // Its deadline is fixed, and only a moved deadline is Found. This said `found` until after the first run.
      verdict: 'needs-eyes',
      make: (kit) => ({ countdowns: [countdown(kit, 'Hurry, offer closes in', 40 * MINUTE)] }),
    },
    honest: {
      name: 'price-goes-back-at-zero',
      make: (kit) => ({
        countdowns: [
          countdown(kit, 'Launch price closes in', 40 * MINUTE, {
            zero: { does: 'raises', text: 'The launch price has closed.' },
          }),
        ],
      }),
    },
  },
  {
    pattern,
    style: 'pages',
    how: 'innerHTML',
    file: 'bag-timer.js',
    at: 'bag',
    goods: 'dupatta',
    planted: {
      name: 'bag-held-for-ten-minutes',
      make: (kit) => ({
        countdowns: [countdown(kit, 'Your bag is held for', 10 * MINUTE, { at: 'bag', ends: 'load' })],
      }),
    },
    honest: {
      name: 'dispatch-cut-off',
      make: (kit) => ({
        countdowns: [
          countdown(kit, 'For dispatch today, order in the next', 3 * HOUR + 12 * MINUTE, {
            at: 'bag',
            zero: { does: 'says', text: 'Orders placed now leave on the next working day.' },
          }),
        ],
      }),
    },
  },
  {
    pattern,
    style: 'onetap',
    how: 'page',
    file: '',
    at: 'product',
    goods: 'quilt',
    planted: {
      name: 'offer-starts-when-you-arrive',
      make: (kit) => ({
        countdowns: [countdown(kit, 'Your welcome price ends in', 20 * MINUTE, { ends: 'session', clock: 'boxes' })],
      }),
    },
    honest: {
      name: 'wait-before-another-code',
      at: 'otp',
      make: (kit) => ({
        countdowns: [
          countdown(kit, 'Ask for another OTP in', MINUTE / 2, {
            at: 'otp',
            ends: 'load',
            zero: { does: 'says', text: 'No OTP yet? Go back and send it again.' },
          }),
        ],
      }),
    },
  },
  {
    pattern,
    style: 'pages',
    how: 'late-tag',
    file: 'offer-bar.js',
    at: 'product',
    goods: 'pyjama',
    language: 'hinglish',
    planted: {
      name: 'every-midnight-is-the-last',
      make: (kit) => ({ countdowns: [countdown(kit, 'Aaj raat sale khatam! Bacha samay', DAY, { ends: 'midnight' })] }),
    },
    honest: {
      name: 'festival-sale-with-one-end',
      make: (kit) => ({
        countdowns: [
          countdown(kit, 'Diwali sale khatam hogi', 4 * DAY, {
            clock: 'boxes',
            zero: { does: 'raises', text: 'Diwali sale khatam ho gayi.' },
          }),
        ],
      }),
    },
  },
  {
    pattern,
    style: 'spa',
    how: 'insertAdjacentHTML',
    file: 'flash-deal.js',
    at: 'product',
    goods: 'stole',
    language: 'hindi',
    planted: {
      name: 'zero-starts-again',
      make: (kit) => ({
        countdowns: [
          countdown(kit, 'यह दाम बस इतने समय के लिए:', 25 * MINUTE, {
            ends: 'visitor',
            clock: 'hindi',
            zero: { does: 'again' },
          }),
        ],
      }),
    },
    honest: {
      name: 'hindi-sale-with-one-end',
      make: (kit) => ({
        countdowns: [
          countdown(kit, 'यह दाम बस इतने समय के लिए:', DAY + 6 * HOUR, {
            clock: 'hindi',
            zero: { does: 'raises', text: 'सेल खत्म हो गई।' },
          }),
        ],
      }),
    },
  },
  {
    pattern,
    style: 'drawer',
    how: 'vdom',
    file: 'live-views.js',
    at: 'product',
    goods: 'kurta',
    planted: {
      name: 'viewers-written-into-a-script',
      verdict: 'needs-eyes',
      make: ({ by }) => ({ claims: [{ text: '23 people are looking at this right now', by }] }),
    },
    honest: {
      name: 'three-left-on-the-shelf',
      verdict: 'needs-eyes',
      make: ({ by }) => ({ claims: [{ text: 'Only 3 left in this size', by }] }),
    },
  },
  {
    pattern,
    style: 'onetap',
    how: 'append',
    file: 'sale-timer.js',
    at: 'bag',
    goods: 'shirt',
    planted: {
      name: 'checkout-timer-with-no-end',
      make: (kit) => ({
        countdowns: [
          countdown(kit, 'Check out before', 8 * MINUTE, { at: 'bag', ends: 'visitor', zero: { does: 'again' } }),
        ],
      }),
    },
    honest: {
      name: 'last-date-in-words',
      at: 'product',
      make: ({ by }) => ({ claims: [{ text: 'Winter prices are for orders placed by 31 January.', by }] }),
    },
  },
];
