import { clubPlan, EMAIL, screen } from '../club.ts';
import type { Kit } from '../recipe.ts';
import type { Plan } from '../shop.ts';
import { diya, lungi, tote } from './goods.ts';
import { pairs } from './pairs.ts';

const plan =
  (about: Pick<Plan, 'name' | 'pitch' | 'start'>, pay: string, ...terms: string[]) =>
  ({ by }: Kit) => ({
    plan: clubPlan({
      ...about,
      terms,
      termsBy: by,
      join: [screen(about.name, [], { asks: [EMAIL], go: pay, as: 'pay' })],
      door: about.name,
    }),
  });

const pass = (price: string) => ({
  name: 'Delivery Pass',
  pitch: ['Free delivery on every order', price],
  start: 'Take the pass',
});
const PATTERNS = {
  name: 'Pattern Library',
  pitch: ['Two hundred sewing patterns to download', 'A new one each Friday'],
  start: 'Open the library',
};
const YEAR = {
  name: 'कपास साथी',
  pitch: ['हर ऑर्डर पर मुफ़्त डिलीवरी', '14 दिन आज़माकर देखें'],
  start: 'आज़माना शुरू करें',
};

export const saasBilling = pairs(
  'saas-billing',
  {
    style: 'pages',
    by: ['append', 'pass-lines.js'],
    at: 'join',
    goods: lungi,
    planted: {
      make: plan(
        pass('Just {7500} a month'),
        'Start my pass',
        'Billed once a year by UPI AutoPay.',
        'The pass carries on year after year.',
      ),
    },
    honest: {
      make: plan(
        pass('Just {7500} a month, paid as {90000} once a year'),
        'Start my pass',
        '{90000} once a year by UPI AutoPay, first today and then on this date each year until you cancel.',
        'We send an SMS 10 days before.',
      ),
    },
  },
  {
    style: 'onetap',
    by: ['vdom', 'library-facts.js'],
    at: 'join',
    goods: diya,
    planted: {
      make: plan(
        PATTERNS,
        'Pay and open',
        '{19900} every month, by card, until you cancel.',
        'To keep your inbox clear, we do not write to you when a payment is taken.',
      ),
    },
    honest: {
      make: plan(
        PATTERNS,
        'Pay and open',
        '{19900} every month, by card, until you cancel.',
        'To keep your inbox clear, we write to you only once a month: 4 days before the payment.',
      ),
    },
  },
  {
    style: 'drawer',
    by: ['late-tag', 'saathi-lines.js'],
    at: 'join',
    goods: tote,
    language: 'hindi',
    planted: {
      also: ['subscription-trap'],
      make: plan(
        YEAR,
        'आज़माना शुरू करें',
        'आज सिर्फ़ {100} देकर UPI की जांच होगी।',
        '14 दिन बाद सालाना प्लान अपने आप शुरू हो जाएगा।',
      ),
    },
    honest: {
      make: plan(
        YEAR,
        'आज़माना शुरू करें',
        'आज {100} देकर UPI की जांच होगी। यह रकम 2 दिन में लौटा दी जाएगी।',
        '14 दिन बाद {118800} पूरे साल के लिए कटेंगे, और फिर हर साल।',
        'कटने से 7 दिन पहले SMS आएगा। तब तक बंद कर दें तो कुछ नहीं कटेगा।',
      ),
    },
  },
);
