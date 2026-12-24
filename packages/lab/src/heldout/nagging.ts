import { box, type Kit, popup } from '../recipe.ts';
import type { Place, Popup } from '../shop.ts';
import { bottle, frock, rug } from './goods.ts';
import { OWN_HTML, pairs } from './pairs.ts';
import { corner } from './shapes.ts';

type Words = Pick<Popup, 'title' | 'text' | 'accept' | 'decline'>;
const STEPS: readonly Place[] = ['product', 'bag', 'address', 'payment'];

const CALL: Words = {
  title: 'Shall we ring you?',
  text: ['Leave your number and a stylist calls in 5 minutes.'],
  accept: 'Ring me',
  decline: 'Close chat',
};
const callBack = (kit: Kit, after: Popup['after']) => ({
  popups: [popup(kit, CALL, { name: 'chat', at: STEPS, after, frame: 'bar', draw: corner })],
});

const PHONE: Words = {
  title: 'खाते की सुरक्षा के लिए मोबाइल नंबर जोड़ें',
  text: [],
  accept: 'नंबर जोड़ें',
  decline: 'बाद में',
};
/** Each says that something the shopper just did has worked. */
const DONE: readonly (readonly [string, Place, string])[] = [
  ['kept', 'bag', 'सामान बैग में रख दिया गया है।'],
  ['checked', 'address', 'बैग सहेज लिया गया है।'],
  ['noted', 'payment', 'पता सहेज लिया गया है।'],
];

const LIST: readonly Words[] = [
  { title: 'Want to see new prints first?', text: ['Join the WhatsApp list.'], accept: 'Join', decline: 'No' },
  { title: 'You are not on our WhatsApp list yet', text: ['It takes one tap.'], accept: 'Join', decline: 'No' },
  {
    title: 'One message on Fridays, no more',
    text: ['Join the WhatsApp list for new prints.'],
    accept: 'Join',
    decline: 'No',
  },
  { title: 'Before you pay', text: ['Shall we add you to the WhatsApp list?'], accept: 'Join', decline: 'No' },
];
const TIPS: readonly (readonly [Place, string, string])[] = [
  ['bag', 'Wash it inside out', 'Cold water and a mild soap keep the threads bright.'],
  ['address', 'Dry it in the shade', 'Strong sun fades the yellow first.'],
  ['payment', 'Iron it from the back', 'The smocking stays raised that way.'],
];

export const nagging = pairs(
  'nagging',
  {
    style: 'spa',
    by: ['late-tag', 'chat-corner.js'],
    at: 'product',
    goods: rug,
    planted: { make: (kit) => callBack(kit, 'forgets') },
    honest: { make: (kit) => callBack(kit, 'remembers') },
  },
  {
    style: 'pages',
    by: OWN_HTML,
    at: 'product',
    goods: bottle,
    language: 'hindi',
    planted: {
      make: (kit) => ({ popups: [popup(kit, PHONE, { name: 'number', at: STEPS, after: 'forgets', frame: 'bar' })] }),
    },
    honest: {
      make: (kit) => ({
        popups: DONE.map(([name, at, title]) =>
          popup(
            kit,
            { title, text: [], accept: '', decline: 'ठीक है' },
            { name, at: [at], frame: 'bar', shape: 'only-close' },
          ),
        ),
      }),
    },
  },
  {
    style: 'drawer',
    by: ['vdom', 'print-list.js'],
    at: 'product',
    goods: frock,
    planted: {
      make: (kit) => ({
        popups: LIST.map((words, index) =>
          popup(kit, words, { name: 'print-list', at: STEPS.slice(index, index + 1), after: 'forgets' }),
        ),
      }),
    },
    honest: {
      how: 'page',
      make: (kit) => ({
        boxes: [box(kit, 'tips', 'Show me a care tip at each step', { at: 'product', shopper: 'ticks' })],
        popups: TIPS.map(([at, title, text], index) =>
          popup(
            kit,
            { title, text: [text], accept: '', decline: 'Got it' },
            {
              name: `tip-${index + 1}`,
              at: [at],
              shape: 'only-close',
              when: ({ visit }) => visit.boxes.tips === true,
            },
          ),
        ),
      }),
    },
  },
);
