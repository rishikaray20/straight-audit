// Puts a view into a whole page, or hands it over alone when a script asked for it.
import { priceNow, titleOf } from './bill.ts';
import { pathOf } from './paths.ts';
import { scriptFiles } from './scripts/files.ts';
import type { Place, Shop } from './shop.ts';
import { type El, h, toHtml } from './tree.ts';
import { address, otp, payment, phone } from './views/checkout.ts';
import { bag, product } from './views/goods.ts';
import { popupsHere } from './views/popup.ts';
import { account, club, screen } from './views/screen.ts';
import type { Scene } from './visit.ts';
import { WORDS } from './words.ts';

export interface View {
  readonly title: string;
  readonly main: El;
  readonly popups: readonly El[];
}

const withPlan = (scene: Scene, draw: (scene: Scene, plan: NonNullable<Shop['plan']>) => El) =>
  scene.shop.plan ? draw(scene, scene.shop.plan) : h('p', null, 'Not in this shop.');

const DRAW: Readonly<Record<Place, (scene: Scene) => El>> = {
  product,
  bag,
  phone,
  otp,
  gate: (scene) => screen(scene, 'gate'),
  address,
  payment,
  club: (scene) => withPlan(scene, club),
  join: (scene) => screen(scene, 'join'),
  account: (scene) => withPlan(scene, account),
  leave: (scene) => screen(scene, 'leave'),
};

/** The same tree with one more element at the end of the one that has this id. */
const withPiece = (tree: El, into: string, piece: El): El => ({
  ...tree,
  kids: [
    ...tree.kids.map((kid) => (typeof kid === 'string' ? kid : withPiece(kid, into, piece))),
    ...(tree.attrs.id === into ? [piece] : []),
  ],
});

const mainOf = (scene: Scene): El =>
  scene.shop.pieces
    .filter(({ at, by }) => at === scene.place && by.how === 'page')
    .reduce((tree, { into, tree: draw }) => withPiece(tree, into, draw(scene)), DRAW[scene.place](scene));

export const viewOf = (scene: Scene): View => ({
  title: `${titleOf(scene.shop)} | Kapas Lane`,
  main: mainOf(scene),
  popups: popupsHere(scene),
});

/** The view alone, for the drawer and the single page. */
export const fragment = ({ main, popups }: View): El => h('div', { class: 'view' }, main, popups);

const structured = (scene: Scene) => {
  if (scene.place !== 'product' || scene.shop.look.jsonLd === 'no') return '';
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: titleOf(scene.shop),
    offers: {
      '@type': 'Offer',
      price: (priceNow(scene) / 100).toFixed(2),
      priceCurrency: 'INR',
      availability: 'https://schema.org/InStock',
    },
  };
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>\n`;
};

const header = (shop: Shop) =>
  h(
    'header',
    { class: 'top' },
    h('a', { class: 'brand', href: pathOf(shop, { place: 'product', index: 0 }) }, 'Kapas Lane'),
    h(
      'nav',
      null,
      h('a', { href: pathOf(shop, { place: 'bag', index: 0 }), 'data-bag': true }, WORDS[shop.language].bag),
      shop.plan && [
        ' ',
        h('a', { href: pathOf(shop, { place: 'club', index: 0 }) }, shop.plan.name),
        ' ',
        h('a', { href: pathOf(shop, { place: 'account', index: 0 }) }, 'Account'),
      ],
    ),
  );

const drawer = h(
  'aside',
  { id: 'cart-drawer', class: 'drawer', 'aria-label': 'Bag', hidden: true },
  h('button', { type: 'button', class: 'plain', 'data-close-drawer': true }, 'Close'),
  h('div', { class: 'drawer-body' }),
);

const footer = h(
  'footer',
  { class: 'foot' },
  h('p', null, 'Kapas Lane, Weavers Row, Jaipur. Clothes made by hand, sent across India.'),
  h('p', null, 'Exchange within 7 days. Write to hello@example.in.'),
);

/** `shop` is the site itself. `frame` is the checkout's own small page inside it. */
export type Role = 'shop' | 'frame';

const body = (scene: Scene, view: View, role: Role): string => {
  const { shop } = scene;
  const spa = shop.style === 'spa';
  const main = spa ? h('main', { id: 'app' }) : h('main', null, view.main);
  const parts = [
    role === 'shop' && header(shop),
    main,
    role === 'shop' && footer,
    shop.style === 'drawer' && drawer,
    h('div', { id: 'popups' }, spa ? [] : view.popups),
  ];
  return parts.map((part) => (part ? toHtml(part) : '')).join('');
};

export const documentOf = (scene: Scene, view: View, role: Role): string => {
  const { look } = scene.shop;
  const lang = scene.shop.language === 'hindi' ? 'hi-IN' : 'en-IN';
  const scripts = scriptFiles(scene.shop, role).map((file) =>
    toHtml(h('script', { src: `assets/${file}`, defer: true })),
  );
  return `<!doctype html>
<html lang="${lang}" data-money="${look.bagPrice}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${toHtml(h('title', null, view.title))}<link rel="icon" href="data:,">
<link rel="stylesheet" href="assets/shop.css">
${structured(scene)}</head>
<body class="${look.theme}">
${body(scene, view, role)}${scripts.join('')}</body>
</html>
`;
};
