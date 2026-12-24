import { clubPlan, EMAIL, screen } from '../club.ts';
import { type Kit, popup } from '../recipe.ts';
import type { Popup, Screen } from '../shop.ts';
import { cushion, planter, waistcoat } from './goods.ts';
import { OWN_HTML, pairs } from './pairs.ts';

const crate = ({ by }: Kit, no: string) => ({
  pickers: [
    {
      name: 'crate',
      title: 'Send it in a wooden crate?',
      at: 'bag' as const,
      choices: [
        { value: 'yes', label: 'Yes, crate it', amount: 14000 },
        { value: 'no', label: no, amount: 0 },
      ],
      starts: '',
      needed: true,
      shopper: 'no',
      by,
    },
  ],
});

const friends = (words: string, extra: Partial<Screen>) => () => ({
  plan: clubPlan({
    name: 'Dhaaga Dost',
    pitch: ['Har mahine ek bunkar ki kahani', 'Har order par free delivery', 'Har mahine {12000}'],
    start: 'Dost banein',
    terms: [
      'Har mahine {12000} UPI AutoPay se katenge, jab tak aap band na karein.',
      'Har payment se 3 din pehle SMS aayega.',
    ],
    join: [screen('Dhaaga Dost banein', [], { asks: [EMAIL], go: 'Pay karke judein', as: 'pay' })],
    door: 'Dhaaga Dost plan',
    leave: [screen('Dhaaga Dost plan', [words], extra), screen('Plan band ho gaya', ['Ab koi payment nahi katega.'])],
  }),
});

const turban = (kit: Kit, words: Pick<Popup, 'title' | 'text'>) => ({
  popups: [popup(kit, { ...words, accept: 'साफ़ा जोड़ें', decline: 'रहने दें' }, { at: ['bag'] })],
});

export const confirmShaming = pairs(
  'confirm-shaming',
  {
    style: 'pages',
    by: ['innerHTML', 'crate.js'],
    at: 'bag',
    goods: planter,
    planted: { make: (kit) => crate(kit, 'No, and if it reaches me in pieces I have only myself to blame') },
    honest: { make: (kit) => crate(kit, 'No, send it in the usual box') },
  },
  {
    style: 'spa',
    by: OWN_HTML,
    at: 'leave',
    goods: cushion,
    language: 'hinglish',
    purposes: ['purchase', 'subscribe', 'cancel'],
    planted: {
      make: friends('Aapke jaane se Savita didi ke ghar ka chulha thanda pad jaayega.', {
        go: 'Haan, mujhe unki koi parwah nahi',
        back: 'Main unka saath dunga',
      }),
    },
    honest: {
      make: friends('Aapka plan chalu hai. Band karne par agla payment nahi katega.', {
        go: 'Plan band karein',
        back: 'Plan chalu rakhein',
      }),
    },
  },
  {
    style: 'onetap',
    by: ['append', 'pair-with.js'],
    at: 'bag',
    goods: waistcoat,
    language: 'hindi',
    planted: {
      make: (kit) => turban(kit, { title: 'लोग क्या कहेंगे?', text: ['शादी में बिना साफ़े के गए तो सब हंसेंगे। साफ़ा {39000} में।'] }),
    },
    honest: {
      make: (kit) => turban(kit, { title: 'साथ में साफ़ा भी चाहिए?', text: ['इसी कपड़े का साफ़ा {39000} में मिलता है।'] }),
    },
  },
);
