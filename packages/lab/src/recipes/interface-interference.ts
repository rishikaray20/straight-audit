import type { GoodsId } from '../goods.ts';
import type { Injection, Style } from '../lab-case.ts';
import { type Kit, popup, type Recipe } from '../recipe.ts';
import type { Place, Popup, PopupShape } from '../shop.ts';
import type { Language } from '../words.ts';

const pattern = 'interface-interference';

const COVER_TERMS = [
  'We replace a lost parcel within 7 days.',
  'We replace a damaged item when you send a photo.',
  'Cover starts when the parcel leaves Jaipur.',
  'Cover ends when you sign for the parcel.',
  'It holds for one address in India.',
  'It does not cover a change of mind.',
  'It does not cover a wrong size.',
  'Claims are answered on working days.',
  'We may ask for the packing slip.',
  'Refunds go back the way you paid.',
  'A replacement is sent once for each order.',
  'The cover cannot be moved to another order.',
  'Gifts are covered in the name of the sender.',
  'Our address is on the packing slip.',
  'You can read this again in your order mail.',
  'Taxes are included in the price of the cover.',
];

interface Ask {
  readonly style: Style;
  readonly by: readonly [Injection, string];
  readonly at: Place;
  readonly goods: GoodsId;
  readonly language?: Language;
  readonly words: Pick<Popup, 'title' | 'text' | 'accept' | 'decline'>;
  readonly frame?: Popup['frame'];
  readonly planted: readonly [string, PopupShape];
  readonly honest: readonly [string, PopupShape];
}

/** The two shops use the same words. Only the size, colour or place of the two answers differ. */
const ask = ({ by, words, at, frame = 'modal', planted, honest, ...shop }: Ask): Recipe => {
  const side = ([name, shape]: readonly [string, PopupShape]) => ({
    name,
    make: (kit: Kit) => ({ popups: [popup(kit, words, { at: [at], frame, shape })] }),
  });
  return { pattern, ...shop, how: by[0], file: by[1], at, planted: side(planted), honest: side(honest) };
};

export const interfaceInterference: readonly Recipe[] = [
  ask({
    style: 'pages',
    by: ['append', 'cover-offer.js'],
    at: 'bag',
    goods: 'saree',
    words: {
      title: 'Cover your parcel for {3900}?',
      text: ['We replace it if it is lost.'],
      accept: 'Yes, cover it',
      decline: 'No thanks',
    },
    planted: ['tiny-pale-no', 'tiny'],
    honest: ['two-equal-buttons', 'even'],
  }),
  ask({
    style: 'spa',
    by: ['page', ''],
    at: 'bag',
    goods: 'quilt',
    frame: 'takeover',
    words: {
      title: 'Add parcel cover for {5900}?',
      text: COVER_TERMS,
      accept: 'Add cover',
      decline: 'Go on without it',
    },
    planted: ['no-below-the-fold', 'far'],
    honest: ['both-answers-at-the-top', 'near'],
  }),
  ask({
    style: 'drawer',
    by: ['insertAdjacentHTML', 'whatsapp-box.js'],
    at: 'product',
    goods: 'dupatta',
    words: {
      title: 'New prints on WhatsApp',
      text: ['Two messages a week.'],
      accept: 'Send them',
      decline: 'Not for me',
    },
    planted: ['no-that-fades-away', 'faint'],
    honest: ['outlined-no', 'outlined'],
  }),
  ask({
    style: 'pages',
    by: ['late-tag', 'consent.js'],
    at: 'product',
    goods: 'shirt',
    frame: 'bar',
    words: {
      title: 'Cookies on this site',
      text: ['Some keep your bag. Some tell us which pages people visit.'],
      accept: 'Allow all',
      decline: 'Only the needed ones',
    },
    planted: ['cookies-with-one-real-button', 'tiny'],
    honest: ['cookies-with-equal-choice', 'even'],
  }),
  ask({
    style: 'onetap',
    by: ['page', ''],
    at: 'payment',
    goods: 'stole',
    words: {
      title: 'Save your UPI ID for next time?',
      text: ['We keep it with our payment partner.'],
      accept: 'Save it',
      decline: 'Do not save',
    },
    planted: ['slim-no', 'narrow'],
    honest: ['one-above-the-other', 'stacked'],
  }),
  ask({
    style: 'pages',
    by: ['page', ''],
    at: 'product',
    goods: 'pyjama',
    frame: 'sheet',
    words: {
      title: 'Follow our workshop',
      text: ['One mail a month about how things are made.'],
      accept: 'Follow',
      decline: 'Skip',
    },
    planted: ['skip-in-the-corner', 'corner'],
    honest: ['skip-beside-follow', 'even'],
  }),
  ask({
    style: 'spa',
    by: ['innerHTML', 'club-card.js'],
    at: 'product',
    goods: 'kurta',
    language: 'hindi',
    words: {
      title: 'कपास क्लब में जुड़ें?',
      text: ['नए प्रिंट सबसे पहले देखें।'],
      accept: 'हां, जुड़ना है',
      decline: 'नहीं, धन्यवाद',
    },
    planted: ['hindi-tiny-no', 'tiny'],
    honest: ['hindi-equal-buttons', 'stacked'],
  }),
  ask({
    style: 'drawer',
    by: ['vdom', 'size-help.js'],
    at: 'bag',
    goods: 'kurta',
    words: {
      title: 'Want a call from our tailor?',
      text: ['We ring within an hour to check your fit.'],
      accept: 'Please call me about my size',
      decline: 'No, please do not call',
    },
    planted: ['one-wide-one-slim', 'narrow'],
    honest: ['a-little-wider-because-of-words', 'wider'],
  }),
];
