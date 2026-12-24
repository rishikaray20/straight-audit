// A page may be broken, enormous or against us. The observation must still hold to its contract.
import { COLLECTORS } from '@straight-audit/core';
import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { openPage, read } from './open-page.ts';

const HUGE = 'word '.repeat(60_000);

test('huge text, thousands of prices and thousands of buttons are cut to the limits', () => {
  const page = read(
    `<title>${HUGE}</title><h1>${HUGE}</h1><p>${HUGE}₹1,299</p>${'<div><p>Kurta</p><p>₹499</p></div>'.repeat(2500)}${'<button>Go on</button>'.repeat(1500)}${'<p>Only 2 left in stock</p>'.repeat(600)}${'<label>Name <input></label>'.repeat(600)}<button>${HUGE}</button><div role=dialog>${HUGE}<button>Yes</button><button>No</button></div>`,
  );
  expect(page.rows).toHaveLength(400);
  expect(page.controls).toHaveLength(400);
  expect(page.claims).toHaveLength(400);
  expect(page.fields).toHaveLength(400);
  expect(page.ran).toHaveLength(COLLECTORS.length);
}, 30_000);

test('markup and code in labels stay text', () => {
  const page = read('<div><p>&lt;img src=x onerror=alert(1)&gt; fee <b>₹29</b></p><p>Total <b>₹29</b></p></div>', {
    path: '/cart',
  });
  expect(page.rows[0]?.label).toBe('<img src=x onerror=alert(1)> fee');
});

test('half a character and marks that turn text around do not get through', () => {
  const page = openPage('<div><p id=a></p><p>Total ₹29</p></div>', { path: '/cart' });
  const label = page.doc.getElementById('a') as HTMLElement;
  label.textContent = `\u202eeef \ud83d\u200b ${'x'.repeat(199)}\ud83d\udc55 ₹29`;
  const [row] = page.look().rows;
  expect(row?.label.isWellFormed()).toBe(true);
  expect(row?.label).not.toMatch(/[\u202e\u200b]/);
});

test('text that is made to be slow to read is read in time', () => {
  const slow = [
    `${'x'.repeat(9000)}!`,
    '1'.repeat(9000),
    `${'* '.repeat(4000)}z`,
    `${'a'.repeat(9000)}@`,
    '('.repeat(9000),
  ];
  const page = openPage(slow.map((text) => `<p>${text}</p><p>₹49 ${text}</p>`).join(''), { path: '/cart' });
  // An expression that tries every split of these would not finish in the life of anybody watching.
  expect(page.look({ typed: new Set(['1'.repeat(500), 'x'.repeat(500)]) }).ran).toHaveLength(COLLECTORS.length);
});

test('fields named like the methods of an element do not confuse the walk', () => {
  const page = read(
    `<form><input name=parentElement><input name=parentNode><input name=getAttribute><input name=nodeType><input name=matches><input name=children>
      <div><p>Delivery ₹49</p><p>Total ₹49</p></div><button name=closest>Pay ₹49</button></form><constructor>x</constructor>`,
    { path: '/cart' },
  );
  expect(page.rows.map(({ amount }) => amount)).toEqual([4900, 4900]);
  expect(page.controls).toMatchObject([{ kind: 'pay' }]);
  expect(page.ran).toHaveLength(COLLECTORS.length);
});

test('a page that breaks its own prototypes is still read', () => {
  const page = read(
    `<div><p>Delivery ₹49</p><p>Total ₹49</p></div><script>
      for (const name of ['getAttribute', 'matches', 'closest', 'getBoundingClientRect', 'checkVisibility'])
        Element.prototype[name] = () => { throw new Error('no'); };
      Array.prototype.map = () => [];
      Object.defineProperty(Node.prototype, 'textContent', { get() { return 'lies'; } });
    </script>`,
    { path: '/cart' },
  );
  expect(page.rows.map(({ label }) => label)).toEqual(['Delivery', 'Total']);
});

test('a collector that fails is left out of the list and the others go on', () => {
  const page = openPage('<div><p>Delivery ₹49</p><p>Total ₹49</p></div><button>Pay</button>', { path: '/cart' });
  const seen = page.look({
    keep: (id) => {
      if (/\.c\d/.test(id)) throw new Error('lost');
    },
  });
  expect(seen.ran).not.toContain('controls');
  expect(seen.ran).toContain('rows');
  expect(seen.rows).toHaveLength(2);
  expect(seen.controls).toEqual([]);
});

test('an empty document and one without a body are observations too', () => {
  const page = openPage('');
  expect(page.look().stage).toBe('other');
  page.doc.body.remove();
  expect(page.look().rows).toEqual([]);
  page.doc.documentElement.remove();
  expect(page.look().ran).toHaveLength(COLLECTORS.length);
});

test('any tree of any words is read without breaking the contract', async () => {
  const page = openPage('<main></main>', { path: '/cart' });
  const main = page.doc.querySelector('main') as HTMLElement;
  const words = fc.oneof(
    fc.string({ unit: 'binary', maxLength: 20 }),
    fc.constantFrom(
      '₹',
      '1,299',
      'Total',
      '₹49',
      'FREE',
      '-',
      '02:14:59 left',
      'Only 2 left',
      'Deliver to',
      '%',
      'Qty',
      'कुल',
    ),
  );
  const tag = fc.constantFrom(
    ...[
      'div',
      'p',
      'span',
      'b',
      'del',
      'li',
      'button',
      'a',
      'label',
      'input',
      'select',
      'h1',
      'table',
      'td',
      'dialog',
      'x-y',
    ],
  );
  const attribute = fc.record({
    name: fc.constantFrom(
      'role',
      'aria-label',
      'style',
      'type',
      'id',
      'for',
      'href',
      'value',
      'aria-labelledby',
      'hidden',
    ),
    value: fc.oneof(
      words,
      fc.constantFrom('dialog', 'checkbox', 'radio', 'position:fixed;inset:0', 'display:contents'),
    ),
  });
  const { tree } = fc.letrec<{ tree: Node; parent: Node }>((tie) => ({
    tree: fc.oneof(
      { maxDepth: 4 },
      words.map((text) => document.createTextNode(text)),
      tie('parent'),
    ),
    parent: fc
      .record({
        tag,
        attributes: fc.array(attribute, { maxLength: 3 }),
        children: fc.array(tie('tree'), { maxLength: 5 }),
      })
      .map(({ tag: name, attributes, children }) => {
        const element = document.createElement(name);
        for (const { name: key, value } of attributes) element.setAttribute(key, value);
        element.append(...children.map((child) => child.cloneNode(true)));
        return element;
      }),
  }));
  await fc.assert(
    fc.property(fc.array(tree, { maxLength: 6 }), (nodes) => {
      main.replaceChildren(...nodes.map((node) => node.cloneNode(true)));
      const { ran } = page.look();
      const missing = COLLECTORS.filter((name) => !ran.includes(name));
      // A clock that nobody can read is a loose end. Nothing else may keep a collector from running.
      const showsClock = /\d\s*:\s*\d\d\s*:\s*\d\d/.test(main.textContent);
      expect(missing).toEqual(showsClock && missing.length > 0 ? ['timers'] : []);
    }),
    { numRuns: 120 },
  );
}, 30_000);
