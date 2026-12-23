// The hook must be impossible to notice by using the page, and must name the right script for each way of
// putting something on it.
import type { Origin } from '@straight-audit/core';
import { afterEach, expect, test } from 'vitest';
import { installAttribution, installLinkedHook, linkAttribution, randomChannel } from '../src/index.ts';
import { openPage, script, type Win } from './open-page.ts';

const frames: HTMLIFrameElement[] = [];
afterEach(() => {
  for (const frame of frames.splice(0)) frame.remove();
});

const emptyWindow = (): Win => {
  const frame = document.createElement('iframe');
  frames.push(frame);
  document.body.append(frame);
  return frame.contentWindow as Win;
};

const START = '<ul id="list"><li id="one">one</li><li id="two">two</li></ul><p id="words">words</p>';

/** What a call gives back or throws, in words that can be compared between two windows. */
const outcome = (win: Win, act: (win: Win) => unknown): string => {
  try {
    const result = act(win) as { nodeName?: string; id?: string } | undefined;
    return result?.nodeName ? `${result.nodeName}#${result.id ?? ''}` : String(result);
  } catch (error) {
    return `${(error as Error).name}: ${(error as Error).message}`;
  }
};
const at = (win: Win, id: string) => win.document.getElementById(id) as HTMLElement;

const ACTIONS: readonly (readonly [string, (win: Win) => unknown])[] = [
  ['appendChild', (win) => at(win, 'list').appendChild(win.document.createElement('li'))],
  [
    'appendChild of a fragment',
    (win) => {
      const fragment = win.document.createDocumentFragment();
      fragment.append('a', win.document.createElement('i'));
      return at(win, 'list').appendChild(fragment);
    },
  ],
  ['appendChild of nothing', (win) => at(win, 'list').appendChild(null as unknown as Node)],
  ['appendChild without an argument', (win) => (at(win, 'list').appendChild as () => unknown)()],
  ['appendChild of its own parent', (win) => at(win, 'one').appendChild(at(win, 'list'))],
  ['appendChild on something else', (win) => win.Node.prototype.appendChild.call({} as Node, win.document.body)],
  ['appendChild of another document', (win) => at(win, 'list').appendChild(document.createElement('b'))],
  ['insertBefore', (win) => at(win, 'list').insertBefore(win.document.createElement('li'), at(win, 'two'))],
  ['insertBefore at the end', (win) => at(win, 'list').insertBefore(win.document.createTextNode('x'), null)],
  [
    'insertBefore a stranger',
    (win) => at(win, 'list').insertBefore(win.document.createElement('li'), at(win, 'words')),
  ],
  ['replaceChild', (win) => at(win, 'list').replaceChild(win.document.createElement('li'), at(win, 'one'))],
  ['removeChild', (win) => at(win, 'list').removeChild(at(win, 'one'))],
  ['removeChild of a stranger', (win) => at(win, 'list').removeChild(at(win, 'words'))],
  ['append', (win) => at(win, 'list').append('text', win.document.createElement('li'))],
  ['append of something odd', (win) => at(win, 'list').append(7 as unknown as string, null as unknown as string)],
  ['prepend', (win) => at(win, 'list').prepend(win.document.createElement('li'))],
  ['replaceChildren', (win) => at(win, 'list').replaceChildren('only', win.document.createElement('li'))],
  [
    'before and after',
    (win) => {
      at(win, 'one').before('b');
      return at(win, 'one').after(win.document.createElement('li'));
    },
  ],
  ['before on text', (win) => (at(win, 'words').firstChild as Text).before(win.document.createElement('b'))],
  ['replaceWith', (win) => at(win, 'one').replaceWith('gone', win.document.createElement('li'))],
  ['remove', (win) => at(win, 'one').remove()],
  ['insertAdjacentHTML', (win) => at(win, 'one').insertAdjacentHTML('afterend', '<li>new</li>x')],
  [
    'insertAdjacentHTML in capitals',
    (win) => at(win, 'one').insertAdjacentHTML('BeforeBegin' as InsertPosition, '<li>new</li>'),
  ],
  ['insertAdjacentHTML at no place', (win) => at(win, 'one').insertAdjacentHTML('there' as InsertPosition, 'x')],
  [
    'insertAdjacentElement',
    (win) => at(win, 'one').insertAdjacentElement('beforeend', win.document.createElement('b')),
  ],
  ['insertAdjacentText', (win) => at(win, 'one').insertAdjacentText('afterbegin', 'x')],
  ['innerHTML', (win) => Reflect.set(at(win, 'list'), 'innerHTML', '<li>a<li>b')],
  ['outerHTML', (win) => Reflect.set(at(win, 'one'), 'outerHTML', '<li>a</li><li>b</li>')],
  ['outerHTML of the root', (win) => Reflect.set(win.document.documentElement, 'outerHTML', '<p>x')],
  ['textContent', (win) => Reflect.set(at(win, 'words'), 'textContent', 'other')],
  ['innerText', (win) => Reflect.set(at(win, 'words'), 'innerText', 'two\nlines')],
  ['data', (win) => Reflect.set(at(win, 'words').firstChild as Text, 'data', 'other')],
  ['nodeValue', (win) => Reflect.set(at(win, 'words').firstChild as Text, 'nodeValue', 'other')],
  [
    'a table row and cell',
    (win) => {
      const table = win.document.body.appendChild(win.document.createElement('table'));
      return table.insertRow().insertCell().tagName + table.createTHead().tagName;
    },
  ],
  [
    'a range',
    (win) => {
      const range = win.document.createRange();
      range.setStart(at(win, 'list'), 1);
      return range.insertNode(win.document.createElement('li'));
    },
  ],
  [
    'a shadow root',
    (win) => {
      const root = at(win, 'words').attachShadow({ mode: 'open' });
      root.innerHTML = '<b>x</b>';
      return root.innerHTML;
    },
  ],
  [
    'a normalised text',
    (win) => {
      at(win, 'words').append('a', 'b');
      at(win, 'words').normalize();
      return at(win, 'words').childNodes.length;
    },
  ],
];

test.each(ACTIONS)('%s does what it does without the hook', (_, act) => {
  const run = (prepare: (win: Win) => void) => {
    const win = emptyWindow();
    win.document.body.innerHTML = START;
    prepare(win);
    return [outcome(win, act), win.document.body.innerHTML];
  };
  expect(run(installAttribution)).toEqual(run(() => undefined));
});

const METHODS: readonly (readonly [string, string])[] = [
  ['Node', 'appendChild'],
  ['Node', 'insertBefore'],
  ['Element', 'insertAdjacentHTML'],
  ['Element', 'append'],
  ['CharacterData', 'replaceWith'],
  ['Function', 'toString'],
  ['Document', 'write'],
];

test.each(METHODS)('%s.%s looks like the browser made it', (holder, name) => {
  const describe = (win: Win) => {
    const proto = (win as unknown as Record<string, { prototype: Record<string, unknown> }>)[holder]?.prototype;
    const own = Object.getOwnPropertyDescriptor(proto, name);
    const method = own?.value as () => void;
    const { writable, enumerable, configurable } = own ?? {};
    return [
      ...[writable, enumerable, configurable, method.name, method.length, typeof method],
      ...[String(method), win.Function.prototype.toString.call(method), Object.getOwnPropertyNames(method).join()],
      ...[outcome(win, () => new (method as unknown as new () => unknown)()), 'prototype' in method],
    ];
  };
  const hooked = emptyWindow();
  installAttribution(hooked);
  expect(describe(hooked)).toEqual(describe(emptyWindow()));
});

test('a setter looks like the browser made it, and reading still works', () => {
  const describe = (win: Win) => {
    const { get, set, enumerable } = Object.getOwnPropertyDescriptor(win.Element.prototype, 'innerHTML') ?? {};
    return [get?.name, set?.name, set?.length, String(set), enumerable];
  };
  const hooked = emptyWindow();
  installAttribution(hooked);
  expect(describe(hooked)).toEqual(describe(emptyWindow()));
  expect(() => hooked.Function.prototype.toString.call(7 as unknown as () => void)).toThrow(/toString/);
});

/** A page written by a test has the test on every stack, after the files of the shop. */
const shopScripts = (origin: Origin) =>
  origin.from === 'script' ? origin.chain.filter(({ url }) => !url.startsWith(location.origin)) : [];

const namesIn = ({ look }: ReturnType<typeof openPage>) =>
  look().rows.map(({ label, origin }) => {
    const names = shopScripts(origin).map(({ name }) => name);
    return `${label}: ${names.join(' < ') || origin.from}`;
  });

const BILL = '<div id="bill"><p id="first">Item total ₹1,299</p><p id="total">Total ₹1,299</p></div>';
const FEE = '<p>Platform fee ₹29</p>';

test.each([
  ['appendChild', `const p = document.createElement('p'); p.textContent = 'Platform fee ₹29'; bill.appendChild(p);`],
  ['append', `const p = document.createElement('p'); p.append('Platform fee ₹29'); bill.append(p);`],
  ['before', `const p = document.createElement('p'); p.append('Platform fee ₹29'); total.before(p);`],
  ['insertBefore', `const p = document.createElement('p'); p.append('Platform fee ₹29'); bill.insertBefore(p, total);`],
  [
    'replaceChild',
    `const p = document.createElement('p'); p.append('Platform fee ₹29'); const old = document.createElement('i'); bill.append(old); bill.replaceChild(p, old);`,
  ],
  ['insertAdjacentHTML', `total.insertAdjacentHTML('beforebegin', '${FEE}');`],
  [
    'insertAdjacentElement',
    `const p = document.createElement('p'); p.innerText = 'Platform fee ₹29'; first.insertAdjacentElement('afterend', p);`,
  ],
  [
    'a template',
    `const t = document.createElement('template'); t.innerHTML = '${FEE}'; bill.append(t.content.cloneNode(true));`,
  ],
  ['a range', `bill.append(document.createRange().createContextualFragment('${FEE}'));`],
])('a line put there with %s is the script’s, and the lines beside it are not', (_, code) => {
  const names = namesIn(openPage(BILL + script('fees.js', code), { path: '/cart' }));
  expect(names.toSorted()).toEqual(['Item total: page', 'Platform fee: fees.js', 'Total: page']);
});

test('innerHTML makes everything inside the script’s, but a page element moved around stays the page’s', () => {
  const page = openPage(
    `${BILL}<div id="box"></div>${script('draw.js', `box.innerHTML = '${FEE}'; bill.append(first);`)}`,
    { path: '/cart' },
  );
  expect(namesIn(page).toSorted()).toEqual(['Item total: page', 'Platform fee: draw.js', 'Total: page']);
});

test('new words in an old line name the script, and a total that was only worked out again does not', () => {
  const page = openPage(
    BILL.replace('</p>', '</p><p id="extra">Delivery ₹49</p>') +
      script('sum.js', `extra.firstChild.data = 'Delivery ₹99'; total.textContent = 'Total ₹1,398';`),
    { path: '/cart' },
  );
  expect(namesIn(page)).toEqual(['Item total: page', 'Delivery: sum.js', 'Total: page']);
});

test('a helper that inserts for another file comes first and is marked as a library', () => {
  const page = openPage(
    `${BILL}${script('vendor/jquery.min.js', 'window.put = (box, html) => { box.insertAdjacentHTML("beforeend", html); };')}${script('checkout-fees.js', `put(bill, '${FEE}');`)}`,
    { path: '/cart' },
  );
  const fee = page.look().rows.find(({ label }) => label === 'Platform fee');
  expect(fee && shopScripts(fee.origin)).toMatchObject([
    { name: 'jquery.min.js', library: true },
    { name: 'checkout-fees.js', library: false, url: 'https://shop.example.in/assets/checkout-fees.js' },
  ]);
});

test('a theme block is named by the id its markup has, whoever put the line there', () => {
  const page = openPage(
    `<div id="shopify-section-cart-extras">${BILL}<script>total.insertAdjacentHTML('beforebegin', '${FEE}')</script></div>`,
    { path: '/cart' },
  );
  const [first, fee] = page.look().rows;
  expect(first?.origin).toEqual({ from: 'page', block: 'cart-extras' });
  expect(fee?.origin).toMatchObject({ from: 'script', block: 'cart-extras' });
  const editor = `{"type":"shopify:\\/\\/apps\\/fees\\/blocks\\/bar"}`;
  const app = openPage(`<div data-shopify-editor-block='${editor}'>${BILL}</div>`, { path: '/cart' });
  expect(app.look().rows[0]?.origin).toEqual({ from: 'page', block: 'shopify://apps/fees/blocks/bar' });
});

test('a page that formats its own stacks is still read, and its formatter is never called for that', () => {
  const page = openPage(
    `${BILL}<script>window.calls = 0; Error.prepareStackTrace = () => { window.calls += 1; return []; }</script>${script('fees.js', `total.insertAdjacentHTML('beforebegin', '${FEE}');`)}`,
    { path: '/cart' },
  );
  expect(namesIn(page)).toContain('Platform fee: fees.js');
  expect((page.win as unknown as { calls: number }).calls).toBe(0);
  expect(typeof Object.getOwnPropertyDescriptor(page.win.Error, 'prepareStackTrace')?.value).toBe('function');
});

test('a page that replaces what the hook uses does not stop it', () => {
  const page = openPage(
    `${BILL}<script>
      Object.defineProperty(Node.prototype, 'parentNode', { get() { return null; } });
      Object.defineProperty(Node.prototype, 'isConnected', { get() { return false; } });
      WeakMap.prototype.set = () => { throw new Error('no'); };
    </script>${script('fees.js', `total.insertAdjacentHTML('beforebegin', '${FEE}');`)}`,
    { path: '/cart' },
  );
  expect(namesIn(page)).toContain('Platform fee: fees.js');
});

test('without the hook an origin is unknown and never guessed', () => {
  const page = openPage(BILL, { path: '/cart' });
  const missing = linkAttribution(page.win, 'nobody-listens');
  expect(page.look({ attribution: missing }).rows[0]?.origin).toEqual({ from: 'unknown', why: 'hook-missing' });
});

test('the linked hook answers the first caller only, about nodes and about text', () => {
  const win = emptyWindow();
  installLinkedHook(win);
  const linked = linkAttribution(win, randomChannel());
  win.document.body.append('words', win.document.createElement('p'));
  const { originOf } = linked;
  const [words, element] = win.document.body.childNodes;
  expect(originOf(words as Node).from).toBe('script');
  expect(originOf(element as Node).from).toBe('script');
  expect(originOf(win.document.documentElement)).toEqual({ from: 'page' });
  const late = linkAttribution(win, randomChannel());
  expect(late.originOf(element as Node)).toEqual({ from: 'unknown', why: 'hook-missing' });
});

test('an answer the page made up is checked before it is used', () => {
  const win = emptyWindow();
  let channel = '';
  win.addEventListener('straight-audit:hello', (event) => {
    channel = (event as CustomEvent).detail;
  });
  const { originOf } = linkAttribution(win, 'agreed');
  const answers: unknown[] = [7, 'nonsense', 'script\nnothing to read', { from: 'page' }];
  win.addEventListener(
    'agreed',
    () => win.dispatchEvent(new CustomEvent(`${channel}:answer`, { detail: answers.shift() })),
    { capture: true },
  );
  const { body } = win.document;
  expect(originOf(body)).toEqual({ from: 'unknown', why: 'hook-missing' });
  expect(originOf(body)).toEqual({ from: 'unknown', why: 'hook-missing' });
  expect(originOf(body)).toEqual({ from: 'unknown', why: 'no-stack' });
  expect(originOf(body)).toEqual({ from: 'unknown', why: 'hook-missing' });
});
