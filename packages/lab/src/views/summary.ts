// The bill in four kinds of markup. Each has a list, room for more rows, and a total.
import { type Bill, billOf, type Row } from '../bill.ts';
import type { BillShape } from '../look.ts';
import { price, rich } from '../money.ts';
import type { Shop } from '../shop.ts';
import { type El, h, type Nested } from '../tree.ts';
import type { Scene } from '../visit.ts';
import { WORDS } from '../words.ts';

interface Shape {
  readonly row: (label: Nested, amount: El) => El;
  readonly whole: (rows: readonly El[], total: readonly [string, El]) => El;
}

const MORE = 'summary-more';
const SHAPES: Readonly<Record<BillShape, Shape>> = {
  table: {
    row: (label, amount) => h('tr', null, h('td', null, label), h('td', { class: 'amt' }, amount)),
    whole: (rows, [label, amount]) =>
      h(
        'table',
        { class: 'bill' },
        h('tbody', null, rows),
        h('tbody', { id: MORE }),
        h('tfoot', null, h('tr', null, h('th', null, label), h('td', { class: 'amt' }, amount))),
      ),
  },
  list: {
    row: (label, amount) => h('div', { class: 'pair' }, h('dt', null, label), h('dd', null, amount)),
    whole: (rows, [label, amount]) =>
      h(
        'div',
        { class: 'bill' },
        h('dl', null, rows),
        h('dl', { id: MORE }),
        h('dl', { class: 'due' }, h('div', { class: 'pair' }, h('dt', null, label), h('dd', null, amount))),
      ),
  },
  rows: {
    row: (label, amount) => h('div', { class: 'pair' }, h('span', null, label), ' ', amount),
    whole: (rows, [label, amount]) =>
      h(
        'div',
        { class: 'bill' },
        h('div', null, rows),
        h('div', { id: MORE }),
        h('div', { class: 'pair due' }, h('strong', null, label), ' ', amount),
      ),
  },
  nested: {
    row: (label, amount) =>
      h(
        'li',
        { class: 'pair' },
        h('div', null, h('span', null, h('span', { class: 'lbl' }, label))),
        h('div', null, h('b', null, amount)),
      ),
    whole: (rows, [label, amount]) =>
      h(
        'div',
        { class: 'bill' },
        h('ul', null, rows),
        h('ul', { id: MORE }),
        h(
          'div',
          { class: 'pair due' },
          h('div', null, h('span', null, h('span', { class: 'lbl' }, label))),
          h('div', null, h('span', null, h('b', null, amount))),
        ),
      ),
  },
};

const shown = (shop: Shop, { amount, free, sum }: Row) =>
  free
    ? h('span', { class: 'price' }, free)
    : price(shop.look.bagPrice, amount, sum ? { 'data-sum': sum, 'data-paise': String(amount) } : {});

/** One row of the bill, also used by scripts that add their own. */
export const billRow = (shop: Shop, row: Row) => SHAPES[shop.look.bill].row(row.label, shown(shop, row));

export const noteTree = (shop: Shop, label: string) => h('p', { class: 'hint' }, rich(shop.look.bagPrice, label));

const notes = ({ shop, place }: Scene) =>
  shop.charges
    .filter(({ counts, by, from }) => counts === 'note' && by.how === 'page' && (from === place || place === 'payment'))
    .map(({ label }) => noteTree(shop, label));

export const summaryParts = (scene: Scene): El[] => {
  const { shop } = scene;
  const words = WORDS[shop.language];
  const { rows, total }: Bill = billOf(scene);
  const due = price(shop.look.bagPrice, total, { 'data-sum': 'total', 'data-paise': String(total) });
  return [
    h('h2', null, words.bill),
    SHAPES[shop.look.bill].whole(
      rows.map((row) => billRow(shop, row)),
      [words.totals[shop.look.total] ?? words.totals[0] ?? '', due],
    ),
    h('div', { id: 'summary-notes' }, notes(scene)),
  ];
};

export const summary = (scene: Scene) => h('section', { id: 'summary', class: 'summary' }, summaryParts(scene));
