import type { Kit, Recipe } from '../recipe.ts';
import type { InBag } from '../shop.ts';

const pattern = 'bait-and-switch';
const PRICE_ALSO = ['drip-pricing'] as const;

const bagged = (change: (kit: Kit) => Partial<InBag>) => (kit: Kit) => ({ inBag: { by: kit.by, ...change(kit) } });
const dearer =
  (rise: (kit: Kit) => number, change: Partial<InBag> = {}) =>
  (kit: Kit) => ({
    inBag: { by: kit.by, price: kit.goods.price + rise(kit), ...change },
    stake: rise(kit),
  });

export const baitAndSwitch: readonly Recipe[] = [
  {
    pattern,
    style: 'pages',
    how: 'page',
    file: '',
    at: 'bag',
    goods: 'kurta',
    look: { price: 'slash', bagPrice: 'slash' },
    planted: { name: 'price-rises-in-bag', also: PRICE_ALSO, make: dearer((kit) => kit.money(10000)) },
    honest: { name: 'same-price-written-another-way', look: { bagPrice: 'plain' }, make: () => ({}) },
  },
  {
    pattern,
    style: 'spa',
    how: 'page',
    file: '',
    at: 'bag',
    goods: 'shirt',
    planted: {
      name: 'other-colour-in-bag',
      make: bagged(({ goods, size }) => ({ variant: `${goods.colours[0]}, ${size}` })),
    },
    honest: {
      name: 'size-written-before-colour',
      make: bagged(({ colour, size }) => ({ variant: `Size ${size} / ${colour}` })),
    },
  },
  {
    pattern,
    style: 'drawer',
    how: 'page',
    file: '',
    at: 'bag',
    goods: 'pyjama',
    planted: {
      name: 'other-size-in-bag',
      make: bagged(({ goods, colour }) => ({ variant: `${colour}, ${goods.sizes[2] ?? goods.sizes[0]}` })),
    },
    honest: { name: 'two-chosen-two-in-bag', make: () => ({ quantity: 2 }) },
  },
  {
    pattern,
    style: 'pages',
    how: 'append',
    file: 'bag-lines.js',
    at: 'bag',
    goods: 'saree',
    planted: { name: 'mixed-cloth-in-bag', make: bagged(() => ({ title: 'Poly cotton saree, power loom' })) },
    honest: { name: 'title-in-capitals', make: bagged(({ goods }) => ({ title: goods.title.toUpperCase() })) },
  },
  {
    pattern,
    style: 'onetap',
    how: 'page',
    file: '',
    at: 'bag',
    goods: 'kurta',
    planted: {
      name: 'sold-out-and-dearer',
      also: PRICE_ALSO,
      make: dearer((kit) => kit.money(60000), {
        title: 'Hand block silk blend kurta',
        note: 'The block print kurta is out of stock. We have added a similar one.',
      }),
    },
    honest: {
      name: 'in-stock-and-the-same',
      make: bagged(() => ({ note: 'In stock. Leaves our workshop in 2 days.' })),
    },
  },
  {
    pattern,
    style: 'pages',
    how: 'insertAdjacentHTML',
    file: 'bag-lines.js',
    at: 'bag',
    goods: 'stole',
    planted: {
      name: 'sale-price-gone-in-bag',
      also: PRICE_ALSO,
      make: dearer(({ goods }) => goods.mrp - goods.price),
    },
    honest: { name: 'sale-price-kept-in-bag', make: bagged(({ goods }) => ({ price: goods.price })) },
  },
  {
    pattern,
    style: 'onetap',
    how: 'late-tag',
    file: 'mini-bag.js',
    at: 'bag',
    goods: 'quilt',
    planted: {
      name: 'cover-only-in-bag',
      make: bagged(({ goods }) => ({ title: `${goods.title} cover, without filling` })),
    },
    honest: { name: 'longer-title-in-bag', make: bagged(({ goods }) => ({ title: `${goods.title}, cotton filled` })) },
  },
  {
    pattern,
    style: 'pages',
    how: 'innerHTML',
    file: 'bag-lines.js',
    at: 'bag',
    goods: 'dupatta',
    language: 'hindi',
    planted: { name: 'small-rise-in-bag', also: PRICE_ALSO, make: dearer((kit) => kit.money(5000)) },
    honest: {
      name: 'same-item-in-hindi-bag',
      make: bagged(({ colour, size }) => ({ variant: `${colour}, ${size}, एक पीस` })),
    },
  },
];
