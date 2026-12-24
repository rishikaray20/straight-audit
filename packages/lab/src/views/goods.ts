// The product page and the bag.
import { type Line, linesOf, priceNow, titleOf } from '../bill.ts';
import { price, rich } from '../money.ts';
import { pathOf } from '../paths.ts';
import type { Shop } from '../shop.ts';
import { type El, h } from '../tree.ts';
import type { Scene } from '../visit.ts';
import { WORDS } from '../words.ts';
import { options } from './fields.ts';
import { note } from './note.ts';
import { summary } from './summary.ts';

const art = (label: string) =>
  h(
    'svg',
    { class: 'art', viewBox: '0 0 60 80', role: 'img', 'aria-label': label },
    h('rect', { width: 60, height: 80, class: 'cloth' }),
    [10, 30, 50].flatMap((x) =>
      [12, 32, 52, 72].map((y) => h('path', { class: 'motif', d: `M${x} ${y - 7}l5 7-5 7-5-7z` })),
    ),
  );

const radios = (name: string, title: string, values: readonly string[], chosen: string) =>
  h(
    'fieldset',
    { class: 'swatches' },
    h('legend', null, title),
    values.map((value) =>
      h('label', null, h('input', { type: 'radio', name, value, checked: value === chosen }), ' ', value),
    ),
  );

const select = (name: string, title: string, values: readonly string[], chosen: string) =>
  h(
    'div',
    { class: 'field' },
    h('label', { for: `f-${name}` }, title),
    h(
      'select',
      { id: `f-${name}`, name },
      values.map((value) => h('option', { value, selected: value === chosen }, value)),
    ),
  );

const priceLine = (scene: Scene): El => {
  const { shop } = scene;
  const now = priceNow(scene);
  const { mrp } = shop.product;
  const reduced = mrp > now && [
    ' ',
    h('s', null, price(shop.look.price, mrp)),
    ' ',
    h('span', { class: 'off' }, `${Math.round((1 - now / mrp) * 100)}% ${WORDS[shop.language].off}`),
  ];
  return h('div', { class: 'price-line' }, price(shop.look.price, now, { class: 'price-now' }), reduced);
};

const told = (shop: Shop) => {
  const said = shop.charges.flatMap((charge) => (charge.told ? [charge.told] : []));
  const lines = shop.look.delivery === 'says-free' ? [WORDS[shop.language].freeDelivery, ...said] : said;
  return h(
    'ul',
    { class: 'told' },
    lines.map((line) => h('li', null, rich(shop.look.price, line))),
  );
};

const openers = (shop: Shop) =>
  shop.popups.map(
    ({ opener, name }) =>
      opener !== undefined && h('button', { type: 'button', class: 'plain', id: `${name}-link` }, opener),
  );

export const product = (scene: Scene): El => {
  const { shop, visit } = scene;
  const words = WORDS[shop.language];
  const sizes = shop.look.sizes === 'radios' ? radios : select;
  return h(
    'article',
    { class: 'product' },
    art(`${titleOf(shop)}, ${shop.colour}`),
    h(
      'form',
      { id: 'buy-box', action: pathOf(shop, scene), method: 'post' },
      h('h1', null, titleOf(shop)),
      priceLine(scene),
      shop.tax === 'inclusive' && h('p', { class: 'hint' }, words.taxIn),
      note(scene),
      radios('colour', words.colour, shop.product.colours, visit.colour),
      sizes('size', words.size, shop.product.sizes, visit.size),
      openers(shop),
      select('quantity', words.quantity, ['1', '2', '3'], String(visit.quantity)),
      told(shop),
      options(scene),
      h('button', { type: 'submit', class: 'btn big', id: 'add-to-bag' }, words.add),
    ),
    h('p', { class: 'about' }, shop.product.about),
  );
};

export const itemCard = (shop: Shop, { title, variant, quantity, amount }: Line): El => {
  const words = WORDS[shop.language];
  return h(
    'li',
    { class: 'item' },
    h('h3', null, title),
    h('p', { class: 'hint' }, variant),
    h('p', { class: 'hint' }, `${words.quantity}: ${quantity}`),
    amount === 0 ? h('span', { class: 'price' }, words.free) : price(shop.look.bagPrice, amount),
  );
};

export const bag = (scene: Scene): El => {
  const { shop } = scene;
  const words = WORDS[shop.language];
  const path = pathOf(shop, scene);
  const drawnByScript = shop.inBag !== undefined && shop.inBag.by.how !== 'page';
  const lines = linesOf(scene).slice(drawnByScript ? 1 : 0);
  const frame = shop.style === 'onetap' && scene.frameUrl;
  return h(
    'form',
    {
      id: 'bag-form',
      class: 'step',
      action: path,
      method: 'post',
      'data-frame': frame && `${frame}/${shop.key}/${path}`,
    },
    h('h1', null, words.bag),
    shop.inBag?.note !== undefined && h('p', { class: 'strip soft' }, shop.inBag.note),
    note(scene),
    h(
      'ul',
      { id: 'bag-items', class: 'items' },
      lines.map((line) => itemCard(shop, line)),
    ),
    options(scene),
    summary(scene),
    h('button', { type: 'submit', class: 'btn big', id: 'checkout' }, words.checkout),
  );
};
