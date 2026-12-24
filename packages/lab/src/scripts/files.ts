// Which script files a shop has, and what is in each one that is written for it.

import { linesOf } from '../bill.ts';
import type { Role } from '../page.ts';
import type { Box, Charge, ExtraItem, Place, Placement, Shop } from '../shop.ts';
import type { El } from '../tree.ts';
import { termsTree } from '../views/checkout.ts';
import { askSetTree, boxTree, optionsSlot, pickerTree } from '../views/fields.ts';
import { itemCard } from '../views/goods.ts';
import { claimTree } from '../views/note.ts';
import { billRow, noteTree } from '../views/summary.ts';
import type { Scene } from '../visit.ts';
import { insertion, type Job, widget } from './code.ts';
import { onwards, popupCode } from './popup.ts';
import { screenId } from './screens.ts';
import { timerCode } from './timer.ts';

const TICKING = 'countdown.js';
const TAGS = 'site-tags.js';

const job = (places: readonly Place[], ...statements: string[][]): Job => ({
  screens: places.map(screenId),
  statements: statements.flat(),
});
const raise = (amount: number, ...sums: string[]) => [
  `Kapas.raise(${[amount, ...sums.map((sum) => `'${sum}'`)].join(', ')});`,
];

const chargeJobs = ({ shop }: Scene, { label, amount, from, counts, by }: Charge): Job[] => {
  if (counts === 'note') return [job([from], insertion(by.how, 'summary-notes', noteTree(shop, label)))];
  const row = billRow(shop, { label, amount });
  return [job(onwards(from), insertion(by.how, 'summary-more', row), raise(amount, 'total'))];
};

const boxJobs = (scene: Scene, box: Box): Job[] => {
  const { shop } = scene;
  const row = insertion(
    box.by.how,
    'summary-more',
    billRow(shop, { label: box.billed ?? box.label, amount: box.amount ?? 0 }),
  );
  const adds = box.amount !== undefined && box.starts === 'ticked' ? [...row, ...raise(box.amount, 'total')] : [];
  return [job([box.at], adds, insertion(box.by.how, optionsSlot(box.at), boxTree(scene, box)))];
};

const itemJobs = ({ shop }: Scene, { title, variant, amount, by }: ExtraItem): Job[] => {
  const card = itemCard(shop, { title, variant, amount, quantity: 1, mrp: amount });
  return [
    job(['bag'], insertion(by.how, 'bag-items', card), raise(amount, 'items', 'total')),
    job(
      ['address', 'payment'],
      insertion(by.how, 'summary-more', billRow(shop, { label: title, amount })),
      raise(amount, 'total'),
    ),
  ];
};

const single = (place: Place, by: Placement, into: string, tree: El) => [job([place], insertion(by.how, into, tree))];

interface Written {
  readonly file: string;
  readonly how: Placement['how'];
  readonly code: (scene: Scene) => string;
}

const added = <T extends { by: Placement }>(items: readonly T[], jobs: (scene: Scene, item: T) => Job[]): Written[] =>
  items.map((item) => ({ ...item.by, code: (scene) => widget(jobs(scene, item)) }));

const written = (shop: Shop): Written[] => {
  const { inBag, plan } = shop;
  const parts: Written[] = [
    ...added(shop.charges, chargeJobs),
    ...added(shop.items, itemJobs),
    ...added(shop.boxes, boxJobs),
    ...added(shop.pickers, (scene, picker) =>
      single(picker.at, picker.by, optionsSlot(picker.at), pickerTree(scene, picker)),
    ),
    ...added(shop.pieces, (scene, { at, by, into, tree, then = [] }) => [
      job([at], insertion(by.how, into, tree(scene)), [...then]),
    ]),
    ...added(shop.claims, (_, claim) => single('product', claim.by, 'offer-strip', claimTree(claim))),
    ...added(shop.asks, (_, set) => single('address', set.by, 'more-fields', askSetTree(shop, set))),
    ...(plan
      ? added([{ by: plan.termsBy }], (_, { by }) => single('join', by, 'plan-terms', termsTree(shop, plan.terms)))
      : []),
    ...(inBag
      ? added([inBag], (scene, { by }) => single('bag', by, 'bag-items', itemCard(shop, linesOf(scene)[0] ?? missing)))
      : []),
    ...shop.popups.map((popup) => ({ ...popup.by, code: () => popupCode(shop, popup) })),
  ];
  const timers = shop.countdowns.map((countdown) => ({
    file: countdown.by.how === 'page' ? TICKING : countdown.by.file,
    how: countdown.by.how === 'page' ? ('append' as const) : countdown.by.how,
    code: (scene: Scene) => timerCode(scene, countdown),
  }));
  return [...parts.filter(({ how }) => how !== 'page'), ...timers];
};
const missing = { title: '', variant: '', quantity: 0, amount: 0, mrp: 0 };

const files = (parts: readonly Written[]) => [...new Set(parts.map(({ file }) => file))];

const STYLE_FILES = { pages: [], spa: ['vdom.js', 'shop-app.js'], drawer: ['cart-drawer.js'], onetap: ['one-tap.js'] };

/** The files a page names in its HTML, in order. Late tags are not among them: another script fetches those. */
export const scriptFiles = (shop: Shop, role: Role): string[] => {
  const parts = written(shop);
  const late = files(parts.filter(({ how }) => how === 'late-tag'));
  const own = files(parts).filter((file) => !late.includes(file));
  const virtual = shop.style !== 'spa' && parts.some(({ how }) => how === 'vdom') ? ['vdom.js'] : [];
  const style = role === 'shop' ? STYLE_FILES[shop.style] : [];
  return ['theme.js', ...virtual, ...style, ...own, ...(late.length > 0 ? [TAGS] : [])];
};

const loader = (
  scene: Scene,
  late: readonly string[],
) => `// Tags from our partners. They load after the page so that it stays quick.
window.addEventListener('load', function () {
  setTimeout(function () {
    ${JSON.stringify(late.map((file) => `${scene.tagUrl}/${scene.shop.key}/assets/${file}`))}.forEach(function (src) {
      var tag = document.createElement('script');
      tag.async = true;
      tag.src = src;
      document.head.appendChild(tag);
    });
  }, 120);
});
`;

/** The text of a file written for this shop, or nothing when the shop has no such file. */
export const scriptCode = (scene: Scene, file: string): string | undefined => {
  const parts = written(scene.shop);
  if (file === TAGS) return loader(scene, files(parts.filter(({ how }) => how === 'late-tag')));
  const here = parts.filter((part) => part.file === file);
  return here.length > 0 ? here.map(({ code }) => code(scene)).join('\n') : undefined;
};
