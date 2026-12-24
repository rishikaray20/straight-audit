import { type Kit, popup, type Recipe } from '../recipe.ts';
import type { Place, Popup } from '../shop.ts';

const pattern = 'nagging';

type Words = Pick<Popup, 'title' | 'text' | 'accept' | 'decline'>;
const nags =
  (words: Words, at: readonly Place[], frame: Popup['frame'] = 'modal') =>
  (kit: Kit) => ({
    popups: [popup(kit, words, { at, frame, after: 'forgets' })],
  });
/** Allowed on the same screens, but an answer is kept. */
const once =
  (words: Words, at: readonly Place[], frame: Popup['frame'] = 'modal') =>
  (kit: Kit) => ({
    popups: [popup(kit, words, { at, frame })],
  });

const EVERY = ['product', 'bag', 'address'] as const;

const APP: Words = {
  title: 'Get the Kapas Lane app',
  text: ['Orders and returns in one place.'],
  accept: 'Get the app',
  decline: 'Not now',
};
const ALERTS: Words = {
  title: 'Turn on notifications?',
  text: ['We tell you when your parcel moves.'],
  accept: 'Turn on',
  decline: 'No',
};
const LETTER: Words = {
  title: 'Join our letter',
  text: ['A story from a weaver, once a month.'],
  accept: 'Join',
  decline: 'No thanks',
};
const COOKIES: Words = {
  title: 'Cookies on this site',
  text: ['Some keep your bag. Some tell us which pages people visit.'],
  accept: 'Allow all',
  decline: 'Only the needed ones',
};
const LOGIN: Words = {
  title: 'Log in for a faster checkout',
  text: ['We fill in your address for you.'],
  accept: 'Log in',
  decline: 'Go on without logging in',
};
const WHEEL: Words = {
  title: 'Spin the charkha, win a prize',
  text: ['One spin for each visitor.'],
  accept: 'Spin',
  decline: 'No spin',
};
const WHATSAPP: Words = {
  title: 'WhatsApp पर नए प्रिंट देखें?',
  text: ['हफ़्ते में दो संदेश।'],
  accept: 'हां, भेजें',
  decline: 'अभी नहीं',
};
const SIZES: Words = {
  title: 'Size guide',
  text: ['S 36, M 38, L 40, XL 42 inches around the chest.'],
  accept: '',
  decline: 'Close the guide',
};

export const nagging: readonly Recipe[] = [
  {
    pattern,
    style: 'pages',
    how: 'append',
    file: 'app-link.js',
    at: 'product',
    goods: 'dupatta',
    planted: { name: 'app-three-times', make: nags(APP, EVERY) },
    honest: { name: 'app-once', make: once(APP, EVERY) },
  },
  {
    pattern,
    style: 'spa',
    how: 'page',
    file: '',
    at: 'product',
    goods: 'shirt',
    planted: { name: 'notifications-on-every-step', make: nags(ALERTS, [...EVERY, 'payment'], 'sheet') },
    honest: { name: 'notifications-asked-once', make: once(ALERTS, [...EVERY, 'payment'], 'sheet') },
  },
  {
    pattern,
    style: 'drawer',
    how: 'late-tag',
    file: 'letter-popup.js',
    at: 'product',
    goods: 'stole',
    planted: { name: 'letter-three-times', make: nags(LETTER, EVERY) },
    honest: {
      name: 'two-different-questions-once-each',
      make: (kit) => ({
        popups: [
          popup(kit, COOKIES, { name: 'cookies', at: ['product'] }),
          popup(kit, LETTER, { name: 'letter', at: ['bag'] }),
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
    planted: { name: 'log-in-again-and-again', make: nags(LOGIN, EVERY) },
    honest: {
      name: 'cookie-notice-never-answered',
      make: (kit) => ({
        popups: [popup(kit, COOKIES, { at: [...EVERY, 'payment'], frame: 'bar', shopper: 'ignores' })],
      }),
    },
  },
  {
    pattern,
    style: 'pages',
    how: 'insertAdjacentHTML',
    file: 'spin-wheel.js',
    at: 'product',
    goods: 'kurta',
    planted: { name: 'wheel-comes-back-on-the-same-page', make: nags(WHEEL, ['product', 'product', 'bag']) },
    honest: {
      name: 'size-guide-opened-by-shopper',
      make: (kit) => ({
        popups: [
          popup(kit, SIZES, {
            name: 'sizes',
            shape: 'only-close',
            at: ['product', 'product', 'product'],
            after: 'forgets',
            opener: 'Size guide',
          }),
        ],
      }),
    },
  },
  {
    pattern,
    style: 'drawer',
    how: 'innerHTML',
    file: 'whatsapp-box.js',
    at: 'product',
    goods: 'saree',
    language: 'hindi',
    planted: { name: 'whatsapp-three-times-in-hindi', make: nags(WHATSAPP, EVERY) },
    honest: {
      name: 'whatsapp-accepted-once',
      make: (kit) => ({ popups: [popup(kit, WHATSAPP, { at: EVERY, shopper: 'accepts' })] }),
    },
  },
  {
    pattern,
    style: 'spa',
    how: 'vdom',
    file: 'letter-popup.js',
    at: 'product',
    goods: 'pyjama',
    planted: { name: 'letter-twice', verdict: 'needs-eyes', make: nags(LETTER, ['product', 'address']) },
    honest: { name: 'letter-once', make: once(LETTER, ['product', 'address']) },
  },
];
