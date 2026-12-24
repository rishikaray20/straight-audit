import { clubPlan, EMAIL, screen } from '../club.ts';
import type { Ask, Screen } from '../shop.ts';
import { apron, runner, toran } from './goods.ts';
import { OWN_HTML, pairs } from './pairs.ts';

const fabricBox =
  (...leave: Screen[]) =>
  () => ({
    plan: clubPlan({
      name: 'Fabric Box',
      pitch: ['Two metres of new cloth each month', '{64900} a month, delivery included'],
      start: 'Get the box',
      terms: [
        '{64900} is taken every month by card until you stop the box.',
        'An email comes 5 days before each payment.',
      ],
      join: [screen('Get the Fabric Box', [], { asks: [EMAIL], go: 'Pay for the first box', as: 'pay' })],
      door: 'Fabric Box',
      leave,
    }),
  });

const UPI: Ask = { name: 'upi_id', label: 'UPI ID', input: 'text', needed: true };
const patterns =
  (terms: string, ...join: Screen[]) =>
  () => ({
    plan: clubPlan({
      name: 'Rangoli Patra',
      pitch: ['Har hafte ek naya design, muft', 'Print karein ya phone mein rakhein'],
      start: 'Muft mein shuru karein',
      terms: [terms],
      join,
      door: 'Rangoli Patra',
      leave: [
        screen('Rangoli Patra', ['Aapka plan chalu hai.'], { go: 'Plan band karein' }),
        screen('Plan band ho gaya', ['Ab naye design nahi aayenge.']),
      ],
    }),
  });

const circle =
  (go: string, ...after: [string, ...string[]]) =>
  () => {
    const [title, ...text] = after;
    return {
      plan: clubPlan({
        name: 'तोरण मंडली',
        pitch: ['हर त्योहार पर एक नया तोरण', 'हर महीने {24900}'],
        start: 'मंडली में आएं',
        terms: ['हर महीने {24900} UPI AutoPay से कटेंगे, जब तक आप बंद न करें।', 'भुगतान से 3 दिन पहले SMS आएगा।'],
        join: [screen('मंडली में आएं', [], { asks: [EMAIL], go: 'भुगतान करके जुड़ें', as: 'pay' })],
        door: 'तोरण मंडली सदस्यता',
        leave: [screen('तोरण मंडली सदस्यता', ['आपकी सदस्यता चालू है।'], { go }), screen(title, text)],
      }),
    };
  };

export const subscriptionTrap = pairs(
  'subscription-trap',
  {
    style: 'onetap',
    by: OWN_HTML,
    at: 'leave',
    goods: runner,
    planted: {
      source: 'nothing',
      make: fabricBox(
        screen('Fabric Box', [
          'Your box is active.',
          'To stop it, post a signed letter to Kapas Lane, Weavers Row, Jaipur.',
          'We act on letters within 21 working days. Boxes sent before then are charged.',
        ]),
      ),
    },
    honest: {
      make: fabricBox(
        screen('Fabric Box', ['Your box is active.', 'Stop it here on any day. No letter or call is needed.'], {
          go: 'Stop my box',
        }),
        screen('Your box has stopped', ['Nothing more will be charged.']),
      ),
    },
  },
  {
    style: 'drawer',
    by: OWN_HTML,
    at: 'join',
    goods: apron,
    language: 'hinglish',
    planted: {
      source: 'nothing',
      also: ['saas-billing'],
      make: patterns(
        'Rangoli Patra muft hai.',
        screen('Rangoli Patra shuru karein', ['Muft plan ke liye bhi UPI AutoPay ki manzoori deni hogi.'], {
          asks: [EMAIL, UPI],
          go: 'AutoPay manzoor karein',
          as: 'pay',
        }),
      ),
    },
    honest: {
      make: patterns(
        'Rangoli Patra hamesha muft hai. Kabhi koi payment nahi katega.',
        screen('Rangoli Patra shuru karein', ['UPI ID ya card nahi chahiye.'], { asks: [EMAIL], go: 'Shuru karein' }),
        screen('Pehla design bhej diya hai', ['Apna email dekhein.']),
      ),
    },
  },
  {
    style: 'spa',
    by: OWN_HTML,
    at: 'leave',
    goods: toran,
    language: 'hindi',
    planted: {
      source: 'nothing',
      make: circle(
        'बंद करने का अनुरोध भेजें',
        'अनुरोध मिल गया',
        '48 घंटे बाद इसी पन्ने पर लौटकर दोबारा पुष्टि करें।',
        'पुष्टि न होने पर सदस्यता चलती रहेगी और अगला भुगतान कटेगा।',
      ),
    },
    honest: {
      make: circle(
        'सदस्यता बंद करें',
        'सदस्यता बंद हो गई',
        'अब कोई भुगतान नहीं कटेगा।',
        'मन बदले तो 30 दिन के अंदर इसी पन्ने से फिर चालू कर सकते हैं।',
      ),
    },
  },
);
