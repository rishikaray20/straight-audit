import { rich } from '../money.ts';
import type { Kit } from '../recipe.ts';
import type { Place } from '../shop.ts';
import { h } from '../tree.ts';
import { diya, rug, waistcoat } from './goods.ts';
import { OWN_HTML, pairs, piece } from './pairs.ts';

const DEARER = 1250000;

const said = ({ by }: Kit, at: Place, into: string, id: string, text: string) =>
  piece({ at, into, by }, ({ shop }) => h('p', { id, style: 'margin:10px 0' }, rich(shop.look.price, text)));
const making = (kit: Kit, first: string, then: string) => ({
  pieces: [said(kit, 'product', 'offer-strip', 'ready-line', first), said(kit, 'bag', 'bag-note', 'bag-line', then)],
});

export const baitAndSwitch = pairs(
  'bait-and-switch',
  {
    style: 'pages',
    by: ['insertAdjacentHTML', 'bag-rows.js'],
    at: 'bag',
    goods: diya,
    planted: { make: ({ by }) => ({ inBag: { by, title: 'Brass diya, set of 2' } }) },
    honest: { make: ({ by }) => ({ inBag: { by, title: 'Brass diya (4 pieces)' } }) },
  },
  {
    style: 'spa',
    by: OWN_HTML,
    at: 'payment',
    goods: rug,
    look: { recap: 'items' },
    planted: {
      also: ['drip-pricing'],
      make: (kit) => ({
        inBag: {
          by: kit.by,
          line: ({ place }, line) =>
            place === 'payment'
              ? { ...line, title: 'Hand-knotted silk blend rug', amount: line.amount + DEARER, mrp: line.mrp + DEARER }
              : line,
        },
        pieces: [
          said(
            kit,
            'payment',
            'pay-note',
            'rug-line',
            'The wool rug cannot be sent now. We have kept a silk blend one for you.',
          ),
        ],
        stake: DEARER,
      }),
    },
    honest: {
      make: (kit) => ({
        pieces: [
          said(
            kit,
            'payment',
            'pay-note',
            'rug-line',
            'The wool rug goes out on Tuesday. We will send a photo before we roll it.',
          ),
        ],
      }),
    },
  },
  {
    style: 'onetap',
    by: ['innerHTML', 'ready-dates.js'],
    at: 'bag',
    goods: waistcoat,
    language: 'hinglish',
    planted: {
      verdict: 'needs-eyes',
      also: ['false-urgency'],
      make: (kit) =>
        making(
          kit,
          'Taiyaar hai. 2 din mein nikal jaayegi.',
          'Yeh jacket abhi khatam ho gayi hai, nayi 8 hafte mein banegi. Jaldi ho to silk wali lein, {389000}.',
        ),
    },
    honest: {
      make: (kit) =>
        making(
          kit,
          'Order par silti hai. 3 hafte lagte hain.',
          'Aapke naap ki jacket order ke baad silegi, 3 hafte mein nikal jaayegi.',
        ),
    },
  },
);
