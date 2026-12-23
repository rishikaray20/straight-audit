// Measures how often the right file is named for each way of putting a line on a page, and prints it.
import { expect, test } from '@playwright/test';
import { type Observation, observation } from '@straight-audit/core';
import { culprit } from '@straight-audit/core/copy';
import { captureScript, openSideWorld, startShop } from './shop.ts';

const LINES = 4;
const each = (make: (index: number) => string) => Array.from({ length: LINES }, (_, index) => make(index)).join('\n');
const box = (id: string) => `<section><div id="${id}"></div></section>`;

/** `name` is the file that should be named. The label of each line starts with the id of its method. */
const METHODS: readonly { id: string; how: string; name: string; code: string }[] = [
  {
    ...{ id: 'append', how: 'append and appendChild', name: 'append.js' },
    code: each(
      (index) =>
        `{ const p = document.createElement('p'); p.textContent = 'append fee ${index} \u20b91${index}'; append.${index % 2 ? 'append' : 'appendChild'}(p); }`,
    ),
  },
  {
    ...{ id: 'adjacent', how: 'insertAdjacentHTML', name: 'adjacent.js' },
    code: each(
      (index) => `adjacent.insertAdjacentHTML('beforeend', '<p>adjacent fee ${index} <b>\u20b92${index}</b></p>');`,
    ),
  },
  {
    ...{ id: 'markup', how: 'innerHTML', name: 'markup.js' },
    code: `markup.innerHTML = \`${each((index) => `<p>markup fee ${index} <b>\u20b93${index}</b></p>`)}\`;`,
  },
  {
    ...{ id: 'now', how: 'virtual DOM, drawn at once', name: 'now.js' },
    code: `draw(now, [${each((index) => `h('p', 'now fee ${index} ', h('b', '\u20b94${index}')),`)}]);`,
  },
  {
    ...{ id: 'later', how: 'virtual DOM, drawn later', name: 'later.js' },
    code: `drawLater(later, () => [${each((index) => `h('p', 'later fee ${index} ', h('b', '\u20b95${index}')),`)}]);`,
  },
  {
    ...{ id: 'tag', how: 'late tag of another company', name: 'tag.js' },
    code: each((index) => `tag.insertAdjacentHTML('beforeend', '<p>tag fee ${index} \u20b96${index}</p>');`),
  },
  {
    ...{ id: 'helper', how: 'through the helper of a library', name: 'cod-fee.js' },
    code: each((index) => `put(helper, '<p>helper fee ${index} \u20b97${index}</p>');`),
  },
];

const VDOM = `
window.h = (type, ...children) => ({ type, children });
const make = (node) => {
  if (typeof node === 'string') return document.createTextNode(node);
  const element = document.createElement(node.type);
  for (const child of node.children) element.appendChild(make(child));
  return element;
};
window.draw = (root, nodes) => { for (const node of nodes) root.insertBefore(make(node), null); };
window.drawLater = (root, render) => { Promise.resolve().then(() => draw(root, render())); };
window.put = (root, html) => { root.insertAdjacentHTML('beforeend', html); };`;

const LOADER = `addEventListener('load', () => setTimeout(() => {
  const script = document.createElement('script');
  script.src = '/other/tag.js';
  script.onload = () => document.body.classList.add('done');
  document.head.append(script);
}, 50));`;

const PAGE = `<!doctype html><title>Cart</title><h1>Cart</h1>
<section><div id="page">${each((index) => `<p>page fee ${index} <b>\u20b98${index}</b></p>`)}</div></section>
<section><div id="mixed">${each((index) => `<p>own line ${index} \u20b99${index}</p>`)}</div></section>
${METHODS.map(({ id }) => box(id)).join('')}
<script src="/vendor/vdom.js"></script>
${METHODS.filter(({ id }) => id !== 'tag')
  .map(({ name }) => `<script src="/assets/${name}"></script>`)
  .join('')}
<script src="/assets/mixed.js"></script><script src="/assets/loader.js"></script>`;

const FILES = {
  '/cart': PAGE,
  '/vendor/vdom.js': VDOM,
  '/assets/loader.js': LOADER,
  '/assets/mixed.js': `mixed.firstElementChild.insertAdjacentHTML('afterend', '<p>mixed fee \u20b999</p>');`,
  '/other/tag.js': METHODS.find(({ id }) => id === 'tag')?.code ?? '',
  ...Object.fromEntries(METHODS.map(({ name, code }) => [`/assets/${name}`, code])),
};

/** The file a finding would name: the first on the stack that is not a library, or else what there is. */
const namedFor = ({ rows }: Observation, id: string): string[] =>
  rows
    .filter(({ label }) => label.startsWith(`${id} `))
    .map(({ origin }) => (origin.from === 'script' ? (culprit(origin) ?? 'none') : origin.from));

const share = (names: readonly string[], wanted: string) =>
  `${names.filter((name) => name === wanted).length} of ${names.length}`;

test('the right file is named for each way of putting a line on the page', async ({ page }) => {
  const shop = await startShop(FILES);
  const side = await openSideWorld(
    page,
    `${captureScript()}\nglobalThis.linked = capture.linkAttribution(window, capture.randomChannel());`,
  );
  const order = `{ seq: 0, host: 'extension', visit: 'v1', at: '2026-12-23T10:00:00.000Z' }`;
  await page.goto(`${shop.url}/cart`);
  await page.waitForSelector('body.done');
  const linked = observation.parse(
    await side.evaluate(`capture.takeSnapshot({ ...${order}, doc: document, attribution: linked })`),
  );

  const own = await page.context().newPage();
  await own.addInitScript({ path: 'packages/capture/dist/page.js' });
  await own.goto(`${shop.url}/cart`);
  await own.waitForSelector('body.done');
  const direct = observation.parse(
    await own.evaluate(() =>
      straightAudit.snapshot({ seq: 0, host: 'runner', visit: 'v1', at: '2026-12-23T10:00:00.000Z' }),
    ),
  );
  await shop.close();

  const wanted = [{ id: 'page', how: 'HTML from the server', name: 'page' }, ...METHODS];
  const table = wanted.map(({ id, how, name }) => ({
    'put there by': how,
    'should name': name,
    'page.js': share(namedFor(direct, id), name),
    'hook.js, asked from another world': share(namedFor(linked, id), name),
    'named instead': [...new Set([...namedFor(direct, id), ...namedFor(linked, id)])]
      .filter((other) => other !== name)
      .join(', '),
  }));
  console.table(table);

  for (const seen of [direct, linked]) {
    for (const { id, name } of wanted) {
      expect(namedFor(seen, id), id).toHaveLength(LINES);
      // Nothing of the caller is left on the stack when a framework draws later, so only its own file is known.
      expect(new Set(namedFor(seen, id))).toEqual(new Set([id === 'later' ? 'vdom.js' : name]));
    }
    // A line put between two others does not take them along.
    expect(namedFor(seen, 'mixed')).toEqual(['mixed.js']);
    expect(
      new Set(seen.rows.filter(({ label }) => label.startsWith('own line')).map(({ origin }) => origin.from)),
    ).toEqual(new Set(['page']));
  }
});

test('an inline script is named after its page, and a frame of the same site has its own hook', async ({ page }) => {
  const shop = await startShop({
    '/checkout/cart': `<!doctype html><div id=bill><p>Total \u20b949</p></div><script>bill.insertAdjacentHTML('afterbegin', '<p>Delivery \u20b949</p>')</script><iframe src="/frame" style="width:400px;height:200px"></iframe>`,
    '/frame': `<!doctype html><div id=box><p>Total \u20b920</p></div><script src="/tip.js"></script>`,
    '/tip.js': `box.insertAdjacentHTML('afterbegin', '<p>Tip \u20b920</p>')`,
  });
  await page.addInitScript({ path: 'packages/capture/dist/page.js' });
  await page.goto(`${shop.url}/checkout/cart?token=secret`);
  const seen = observation.parse(
    await page.evaluate(() =>
      straightAudit.snapshot({ seq: 0, host: 'runner', visit: 'v1', at: '2026-12-23T10:00:00.000Z' }),
    ),
  );
  await shop.close();
  const named = seen.rows.map(({ label, origin }) => [
    label,
    origin.from === 'script' ? origin.chain[0]?.name : 'page',
  ]);
  expect(named).toEqual([
    ['Delivery', 'inline script on /checkout/cart'],
    ['Total', 'page'],
    ['Tip', 'tip.js'],
    ['Total', 'page'],
  ]);
  expect(JSON.stringify(seen)).not.toContain('secret');
});
