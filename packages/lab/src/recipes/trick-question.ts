import { box, type Kit, popup, type Recipe } from '../recipe.ts';

const pattern = 'trick-question';

/** One tick box with no price, left as it came. */
const asked =
  (label: string, starts: 'ticked' | 'empty' = 'empty') =>
  (kit: Kit) => ({
    boxes: [box(kit, 'offers', label, { at: 'address', starts })],
  });
const pair = (first: string, second: string) => (kit: Kit) => ({
  boxes: [box(kit, 'by_email', first, { at: 'address' }), box(kit, 'by_sms', second, { at: 'address' })],
});

export const trickQuestion: readonly Recipe[] = [
  {
    pattern,
    style: 'pages',
    how: 'page',
    file: '',
    at: 'address',
    goods: 'kurta',
    planted: {
      name: 'untick-if-you-do-not-want-to-miss',
      make: asked('Untick this if you do not want to stop missing our offers', 'ticked'),
    },
    honest: { name: 'send-me-offers', make: asked('Send me offers by email') },
  },
  {
    pattern,
    style: 'spa',
    how: 'page',
    file: '',
    at: 'address',
    goods: 'saree',
    planted: { name: 'do-not-not-send', make: asked('I do not want to opt out of messages about sales') },
    honest: { name: 'order-news-on-whatsapp', make: asked('Send me news of my order on WhatsApp') },
  },
  {
    pattern,
    style: 'drawer',
    how: 'append',
    file: 'cover-offer.js',
    at: 'bag',
    goods: 'quilt',
    planted: {
      name: 'cancel-means-keep',
      make: (kit) => ({
        popups: [
          popup(
            kit,
            {
              title: 'Do you want to go on without cancelling parcel cover?',
              text: ['Parcel cover is {3900}.'],
              accept: 'Yes, go on',
              decline: 'Cancel',
            },
            { at: ['bag'] },
          ),
        ],
      }),
    },
    honest: {
      name: 'add-it-or-not',
      make: (kit) => ({
        popups: [
          popup(
            kit,
            {
              title: 'Do you want to add parcel cover?',
              text: ['Parcel cover is {3900}.'],
              accept: 'Yes, add it',
              decline: 'No, go on without it',
            },
            { at: ['bag'] },
          ),
        ],
      }),
    },
  },
  {
    pattern,
    style: 'pages',
    how: 'insertAdjacentHTML',
    file: 'contact-choices.js',
    at: 'address',
    goods: 'shirt',
    planted: {
      name: 'one-tick-means-yes-the-next-means-no',
      make: pair('Tick to get offers by email', 'Tick if you would rather not get offers by SMS'),
    },
    honest: {
      name: 'both-ticks-mean-yes',
      make: pair('Tick to get offers by email', 'Tick to get offers by SMS'),
    },
  },
  {
    pattern,
    style: 'onetap',
    how: 'page',
    file: '',
    at: 'address',
    goods: 'stole',
    language: 'hinglish',
    planted: { name: 'hinglish-double-no', make: asked('Agar aap offers na paana nahi chahte to tick na karein') },
    honest: { name: 'hinglish-plain-yes', make: asked('Mujhe offers SMS par bhejein') },
  },
  {
    pattern,
    style: 'spa',
    how: 'late-tag',
    file: 'preferences.js',
    at: 'address',
    goods: 'dupatta',
    planted: {
      name: 'do-not-untick-unless',
      make: asked('Do not untick unless you do not wish to lose your member price', 'ticked'),
    },
    honest: { name: 'do-not-ring-the-bell', make: asked('Do not ring the bell, the baby is asleep') },
  },
  {
    pattern,
    style: 'pages',
    how: 'innerHTML',
    file: 'contact-choices.js',
    at: 'address',
    goods: 'pyjama',
    language: 'hindi',
    planted: {
      name: 'hindi-double-no',
      make: asked('अगर आप ऑफ़र न पाना नहीं चाहते तो यहां निशान न लगाएं'),
    },
    honest: { name: 'hindi-one-plain-no', make: asked('डिलीवरी से पहले फ़ोन न करें') },
  },
  {
    pattern,
    style: 'drawer',
    how: 'vdom',
    file: 'gift-note.js',
    at: 'address',
    goods: 'kurta',
    planted: {
      name: 'leave-empty-to-not-refuse',
      make: asked('Leave this empty if you do not object to not being asked again'),
    },
    honest: { name: 'no-price-slip', make: asked('This is a gift. Do not put the price slip in the box') },
  },
];
