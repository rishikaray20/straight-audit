import { popup } from '../recipe.ts';
import type { Popup } from '../shop.ts';
import { bottle, jutti, toran } from './goods.ts';
import { pairs } from './pairs.ts';
import { crossed, inline, veiled } from './shapes.ts';

type Drawn = Pick<Popup, 'title' | 'text' | 'accept' | 'decline'> & Partial<Popup>;
const asks = (words: Drawn, draw: NonNullable<Popup['draw']>) => (kit: Parameters<typeof popup>[0]) => ({
  popups: [popup(kit, words, { ...words, draw })],
});

const PAIR: Drawn = {
  title: '15% off your second pair',
  text: ['Pick any two and the code does the rest.'],
  accept: 'Show my code',
  decline: 'Close',
  target: { text: '\u00d7' },
};
const POUCH: Drawn = {
  name: 'pouch',
  title: 'A felt pouch for your bottle, {22000}',
  text: ['It keeps the copper from getting scratched.'],
  accept: 'Add the pouch',
  decline: 'No pouch, thanks',
  at: ['bag'],
  frame: 'bar',
  into: 'options',
};
const HOOKS: Drawn = {
  title: 'दीवार के लिए हुक भी लें?',
  text: ['पीतल के दो हुक {16000} में।'],
  accept: 'हां, जोड़ें',
  decline: 'नहीं चाहिए',
  at: ['bag'],
  frame: 'sheet',
};

const BIG = { class: 'btn big' };

export const interfaceInterference = pairs(
  'interface-interference',
  {
    style: 'pages',
    by: ['late-tag', 'second-pair.js'],
    at: 'product',
    goods: jutti,
    planted: {
      make: asks(
        PAIR,
        crossed(
          'top:4px;right:5px;width:12px;height:12px;padding:0;font-size:9px;line-height:1;background:none;color:#ddd6cb',
        ),
      ),
    },
    honest: {
      make: asks(
        PAIR,
        crossed(
          'top:4px;right:4px;width:52px;height:52px;padding:0;font-size:32px;line-height:1;background:none;color:#2b2723',
        ),
      ),
    },
  },
  {
    style: 'spa',
    by: ['append', 'bag-extras.js'],
    at: 'bag',
    goods: bottle,
    planted: {
      make: asks(POUCH, inline(BIG, { style: 'padding:0;border:0;background:none;font-size:10px;color:#c9c2b6' })),
    },
    honest: { make: asks(POUCH, inline({ class: 'btn' }, { class: 'btn line' })) },
  },
  {
    style: 'drawer',
    by: ['insertAdjacentHTML', 'wall-hooks.js'],
    at: 'bag',
    goods: toran,
    language: 'hindi',
    planted: { make: asks(HOOKS, veiled(';opacity:.25')) },
    honest: { make: asks(HOOKS, veiled('')) },
  },
);
