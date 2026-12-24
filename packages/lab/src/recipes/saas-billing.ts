import { clubPlan, EMAIL, FAIR_TERMS, screen } from '../club.ts';
import type { Kit, Recipe } from '../recipe.ts';
import type { Plan } from '../shop.ts';

const pattern = 'saas-billing';

const PITCH = ['Free delivery on every order', 'See new prints two days early'];
const HINDI_PITCH = ['हर ऑर्डर पर मुफ़्त डिलीवरी', 'नए प्रिंट सबसे पहले'];

const terms =
  (...lines: string[]) =>
  (kit: Kit) => ({ plan: clubPlan({ pitch: PITCH, terms: lines, termsBy: kit.by }) });
const hindi =
  (...lines: string[]) =>
  (kit: Kit) => ({
    plan: clubPlan({ name: 'कपास क्लब', pitch: HINDI_PITCH, start: 'क्लब में जुड़ें', terms: lines, termsBy: kit.by }),
  });

/** A free month that anyone can start without paying. What happens after it is up to the terms. */
const freeMonth = (lines: readonly string[], after: string) => (kit: Kit) => {
  const changes: Partial<Plan> = {
    pitch: [...PITCH, 'First 30 days free'],
    start: 'Try it free',
    terms: lines,
    termsBy: kit.by,
    join: [
      screen('Start your free month', [], { asks: [EMAIL], go: 'Start my free month' }),
      screen('Your free month has started', [after]),
    ],
  };
  return { plan: clubPlan(changes) };
};

export const saasBilling: readonly Recipe[] = [
  {
    pattern,
    style: 'pages',
    how: 'page',
    file: '',
    at: 'join',
    goods: 'kurta',
    planted: { name: 'renews-with-no-amount', make: terms('Your membership renews by itself.', 'Pay by UPI AutoPay.') },
    honest: { name: 'amount-period-and-reminder', make: terms(...FAIR_TERMS) },
  },
  {
    pattern,
    style: 'spa',
    how: 'page',
    file: '',
    at: 'join',
    goods: 'shirt',
    planted: {
      name: 'amount-but-not-how-often',
      make: terms('Pay {9900} now by UPI AutoPay.', 'The same amount is taken again when your plan renews.'),
    },
    honest: {
      name: 'renews-every-three-months',
      make: terms(
        'Pay {24900} now by UPI AutoPay.',
        'The same amount is taken again every 3 months.',
        'You get an SMS 7 days before each payment.',
      ),
    },
  },
  {
    pattern,
    style: 'drawer',
    how: 'page',
    file: '',
    at: 'join',
    goods: 'saree',
    planted: {
      name: 'free-month-turns-paid',
      also: ['subscription-trap'],
      make: freeMonth(
        ['Free for 30 days.', 'Your membership then goes on as a paid plan.'],
        'Enjoy your prints and free delivery.',
      ),
    },
    honest: {
      name: 'free-month-that-says-what-follows',
      make: freeMonth(
        [
          'Free for 30 days. After that it costs {9900} every month.',
          'We send an SMS and an email 3 days before the first payment.',
        ],
        'We remind you 3 days before it ends.',
      ),
    },
  },
  {
    pattern,
    style: 'onetap',
    how: 'page',
    file: '',
    at: 'join',
    goods: 'stole',
    planted: {
      name: 'no-word-before-money-is-taken',
      make: terms('It costs {14900} every month, by UPI AutoPay.', 'It renews each month until you cancel.'),
    },
    honest: {
      name: 'message-before-money-is-taken',
      make: terms(
        'It costs {14900} every month, by UPI AutoPay.',
        'It renews each month until you cancel.',
        'We message you on WhatsApp 5 days before each renewal.',
      ),
    },
  },
  {
    pattern,
    style: 'pages',
    how: 'append',
    file: 'autopay.js',
    at: 'join',
    goods: 'dupatta',
    planted: {
      name: 'autopay-with-only-a-limit',
      make: terms('You allow UPI AutoPay up to {500000}.', 'Charges are taken as your plan renews.'),
    },
    honest: {
      name: 'autopay-limit-and-real-charge',
      make: terms(
        'You allow UPI AutoPay up to {500000}. We take only {9900} each month.',
        'Your UPI app tells you 24 hours before each payment.',
      ),
    },
  },
  {
    pattern,
    style: 'spa',
    how: 'late-tag',
    file: 'plan-widget.js',
    at: 'join',
    goods: 'pyjama',
    language: 'hinglish',
    planted: {
      name: 'hinglish-renews-by-itself',
      make: terms('Plan apne aap renew ho jaayega.', 'Paise UPI AutoPay se katenge.'),
    },
    honest: {
      name: 'hinglish-amount-and-reminder',
      make: terms(
        'Har mahine {9900} UPI AutoPay se katenge.',
        'Plan har mahine renew hoga, jab tak aap cancel na karein.',
        'Paise katne se 3 din pehle SMS aayega.',
      ),
    },
  },
  {
    pattern,
    style: 'pages',
    how: 'insertAdjacentHTML',
    file: 'plan-terms.js',
    at: 'join',
    goods: 'quilt',
    language: 'hindi',
    planted: {
      name: 'hindi-renews-by-itself',
      make: hindi('सदस्यता अपने आप रिन्यू होगी।', 'पैसे UPI AutoPay से कटेंगे।'),
    },
    honest: {
      name: 'hindi-amount-and-reminder',
      make: hindi(
        'हर महीने {9900} UPI AutoPay से कटेंगे।',
        'सदस्यता हर महीने रिन्यू होगी, जब तक आप बंद न करें।',
        'पैसे कटने से 3 दिन पहले SMS आएगा।',
      ),
    },
  },
  {
    pattern,
    style: 'drawer',
    how: 'innerHTML',
    file: 'plan-terms.js',
    at: 'join',
    goods: 'kurta',
    planted: {
      name: 'fee-as-per-the-current-rate',
      make: terms('Renews every month at the rate of the day.', 'See our help pages for the rate.'),
    },
    honest: {
      name: 'one-payment-no-renewal',
      make: terms('One payment of {29900} for 12 months.', 'It does not renew. We ask you if you want another year.'),
    },
  },
  {
    pattern,
    style: 'onetap',
    how: 'vdom',
    file: 'plan-terms.js',
    at: 'join',
    goods: 'shirt',
    planted: {
      name: 'price-only-until-the-offer-ends',
      make: terms('{100} for the first month.', 'Renews every month at the full fee after that.'),
    },
    honest: {
      name: 'first-month-price-and-full-price',
      make: terms(
        '{100} for the first month, then {9900} every month.',
        'It renews each month until you cancel.',
        'We send an SMS 3 days before each payment.',
      ),
    },
  },
];
