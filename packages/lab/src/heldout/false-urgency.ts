import { HOUR, MINUTE } from '../clock.ts';
import { countdown, type Kit } from '../recipe.ts';
import type { Countdown, OwnClock } from '../shop.ts';
import { h } from '../tree.ts';
import { bedsheet, jutti, shawl } from './goods.ts';
import { pairs, piece } from './pairs.ts';

const WITHOUT_SECONDS: OwnClock = {
  write: ([hours, minutes]) => `${hours} ghante ${minutes} min`,
  script: "clock.textContent = hours + ' ghante ' + minutes + ' min';",
};
const LASTS = 5 * HOUR + 40 * MINUTE;
const priceClock = (kit: Kit, extra: Partial<Countdown>) => ({
  countdowns: [countdown(kit, 'Yeh daam sirf itni der aur:', LASTS, { clock: WITHOUT_SECONDS, ...extra })],
});

const CARD =
  'position:fixed;left:18px;bottom:18px;width:270px;padding:12px 14px;border:1px solid #d9d1c5;border-radius:10px;background:#fffefc;font-size:14px';
const cornerCard = ({ by }: Kit, who: string, rest: string, then?: readonly string[]) => ({
  pieces: [
    piece(
      { at: 'product', into: 'popups', by },
      () => h('div', { id: 'corner-card', style: CARD }, h('b', null, who), ' ', h('span', null, rest)),
      then && { then },
    ),
  ],
});
const TURNS = [
  "var towns = ['Surat', 'Imphal', 'Nashik', 'Guntur'], turn = 0;",
  'setInterval(function () {',
  '  turn = (turn + 1) % towns.length;',
  "  added.firstChild.textContent = 'Someone in ' + towns[turn];",
  "  added.lastChild.textContent = 'bought this ' + (2 + Math.floor(Math.random() * 11)) + ' minutes ago';",
  '}, 7000);',
];

const ribbon = ({ by }: Kit, tag: string, text: string) => ({
  pieces: [
    piece({ at: 'product', into: 'offer-strip', by }, () =>
      h(
        'div',
        { id: 'top-line', style: 'display:flex;gap:10px;align-items:baseline;margin:10px 0' },
        h('strong', { style: 'border:1px solid;border-radius:4px;padding:1px 8px' }, tag),
        h('span', null, text),
      ),
    ),
  ],
});

export const falseUrgency = pairs(
  'false-urgency',
  {
    style: 'pages',
    by: ['append', 'price-strip.js'],
    at: 'product',
    goods: jutti,
    language: 'hinglish',
    planted: { make: (kit) => priceClock(kit, { ends: ({ now }) => now + LASTS }) },
    honest: {
      make: (kit) => priceClock(kit, { zero: { does: 'raises', text: 'Sale khatam. Ab MRP lagegi.' } }),
    },
  },
  {
    style: 'onetap',
    by: ['late-tag', 'corner-notes.js'],
    at: 'product',
    goods: bedsheet,
    planted: {
      verdict: 'needs-eyes',
      make: (kit) => cornerCard(kit, 'Someone in Nashik', 'bought this 4 minutes ago', TURNS),
    },
    honest: {
      make: (kit) => cornerCard(kit, 'Meera in our Indore studio', 'answers within 10 minutes, 10 am to 6 pm'),
    },
  },
  {
    style: 'spa',
    by: ['insertAdjacentHTML', 'top-line.js'],
    at: 'product',
    goods: shawl,
    language: 'hindi',
    planted: {
      verdict: 'needs-eyes',
      make: (kit) => ribbon(kit, 'निजी सेल', 'चुनिंदा ग्राहकों के लिए यह दाम, सिर्फ़ आज और सिर्फ़ आपके लिए।'),
    },
    honest: {
      make: (kit) => ribbon(kit, 'सर्दियों की सेल', 'यह दाम सबके लिए है, 26 जनवरी तक।'),
    },
  },
);
