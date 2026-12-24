import type { GoodsId } from '../goods.ts';
import type { Injection, Style } from '../lab-case.ts';
import { popup, type Recipe } from '../recipe.ts';
import type { Place, Popup } from '../shop.ts';
import type { Language } from '../words.ts';

const pattern = 'confirm-shaming';

interface Refusal {
  readonly style: Style;
  readonly by: readonly [Injection, string];
  readonly at: Place;
  readonly goods: GoodsId;
  readonly language?: Language;
  readonly words: Pick<Popup, 'title' | 'text' | 'accept'>;
  readonly frame?: Popup['frame'];
  /** The name of the case, and the words on the button that says no. */
  readonly planted: readonly [string, string];
  readonly honest: readonly [string, string];
}

/** The two shops ask the same thing in the same way. Only the words for "no" differ. */
const refusal = ({ by, words, at, frame = 'modal', planted, honest, ...shop }: Refusal): Recipe => {
  const side = ([name, decline]: readonly [string, string]) => ({
    name,
    make: (kit: Parameters<Recipe['planted']['make']>[0]) => ({
      popups: [popup(kit, { ...words, decline }, { at: [at], frame })],
    }),
  });
  return { pattern, ...shop, how: by[0], file: by[1], at, planted: side(planted), honest: side(honest) };
};

export const confirmShaming: readonly Recipe[] = [
  refusal({
    style: 'pages',
    by: ['page', ''],
    at: 'product',
    goods: 'kurta',
    words: {
      title: 'Take 10% off your first order',
      text: ['Join our letter. One mail a month.'],
      accept: 'Yes, send it',
    },
    planted: ['likes-paying-full-price', 'No, I like paying full price'],
    honest: ['no-thanks', 'No thanks'],
  }),
  refusal({
    style: 'spa',
    by: ['page', ''],
    at: 'product',
    goods: 'pyjama',
    language: 'hinglish',
    words: {
      title: 'Pehle order par 10% chhoot',
      text: ['Hamare offers WhatsApp par paayein.'],
      accept: 'Haan, bhejein',
    },
    planted: ['does-not-want-to-save', 'Nahi, mujhe paise bachana pasand nahi'],
    honest: ['nahi-dhanyavaad', 'Nahi, dhanyavaad'],
  }),
  refusal({
    style: 'drawer',
    by: ['insertAdjacentHTML', 'welcome-offer.js'],
    at: 'product',
    goods: 'stole',
    language: 'hindi',
    words: { title: 'पहले ऑर्डर पर 10% छूट', text: ['अपना ईमेल दें और कूपन पाएं।'], accept: 'हां, कूपन भेजें' },
    planted: ['fond-of-wasting-money', 'नहीं, मुझे पैसे बर्बाद करना अच्छा लगता है'],
    honest: ['nahin-dhanyavaad-in-hindi', 'नहीं, धन्यवाद'],
  }),
  refusal({
    style: 'onetap',
    by: ['page', ''],
    at: 'payment',
    goods: 'saree',
    words: { title: 'Add {1000} for the weavers\u2019 school?', text: ['It pays for books.'], accept: 'Yes, add it' },
    planted: ['children-can-manage', 'No, the children can manage without me'],
    honest: ['not-this-time', 'Not this time'],
  }),
  refusal({
    style: 'pages',
    by: ['append', 'cover-offer.js'],
    at: 'bag',
    goods: 'quilt',
    words: { title: 'Cover your parcel for {3900}?', text: ['We replace it if it is lost.'], accept: 'Yes, cover it' },
    planted: ['careless-with-things', 'No, I do not care what happens to my things'],
    honest: ['continue-without-cover', 'Continue without cover'],
  }),
  refusal({
    style: 'pages',
    by: ['late-tag', 'style-club.js'],
    at: 'product',
    goods: 'dupatta',
    frame: 'sheet',
    words: { title: 'Get styling notes', text: ['New ways to drape, once a week.'], accept: 'Send me notes' },
    planted: ['happy-to-look-dull', 'No, I am happy to look dull'],
    honest: ['skip', 'Skip'],
  }),
  refusal({
    style: 'spa',
    by: ['innerHTML', 'alerts.js'],
    at: 'bag',
    goods: 'shirt',
    words: { title: 'Know when prices drop?', text: ['We send a note to this browser.'], accept: 'Yes, tell me' },
    planted: ['bad-with-money', 'No, I am bad with money'],
    honest: ['maybe-later', 'Maybe later'],
  }),
  refusal({
    style: 'drawer',
    by: ['vdom', 'fit-guide.js'],
    at: 'bag',
    goods: 'kurta',
    words: { title: 'Check your size first?', text: ['Three questions about fit.'], accept: 'Check my size' },
    planted: ['would-rather-regret-it', 'No, I would rather regret it later'],
    honest: ['knows-the-size', 'No, I know my size'],
  }),
];
