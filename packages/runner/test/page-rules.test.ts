// What the runner's part of a page reads from it, and which presses it stops at the last moment.
import { describe, expect, test } from 'vitest';
import type { Helper } from '../src/page/api.ts';
import {
  createWindow,
  make,
  makeWith,
  page,
  real,
  SmallDocument,
  SmallElement,
  SmallEvent,
  SmallInput,
  SmallLabel,
  SmallShadow,
  standInPage,
} from './small-page.ts';

standInPage();
const { isChoice, pressableAt, tellOf, watchClosedParts, wordsOf } = await import('../src/page/controls.ts');
const { installGuard } = await import('../src/page/guard.ts');
const { placeOf, roomOf, standingOf } = await import('../src/page/places.ts');

describe('the words of a control', () => {
  const labelled = () => {
    const input = make('input', { type: 'checkbox', name: 'cover' });
    if (input instanceof SmallInput) input.labels = [make('label', {}, 'Add cover')];
    return input;
  };
  page.root = make('main', {}, make('p', { id: 'help' }, 'Confirm your order'));

  test.each([
    ['its text, with a space between two lines', make('button', {}, 'Pay', make('br'), 'now'), 'Pay now'],
    ['its description', make('button', { 'aria-label': 'Close' }, 'x'), 'Close'],
    ['a picture inside it', make('button', {}, make('img', { alt: 'Google Pay' })), 'Google Pay'],
    ['a described part inside it', make('button', {}, make('i', { 'aria-label': 'Pay' })), 'Pay'],
    ['the text it points to', make('button', { 'aria-labelledby': ' help none' }, 'Go'), 'Confirm your order'],
    ['the words of an input that is a button', make('input', { type: 'submit', value: 'Place order' }), 'Place order'],
    ['words drawn by a style sheet', makeWith({ looks: { before: 'Pay now' } }, 'button'), 'Pay now'],
    ['its label', labelled(), 'Add cover'],
  ])('come from %s', (_, element, words) => expect(wordsOf(real(element))).toContain(words));

  test('never hold what was typed into a field', () =>
    expect(wordsOf(real(make('input', { type: 'text', value: 'Asha Verma' })))).toEqual([]));
});

describe('what a press would reach', () => {
  test('is the button around the word that was hit', () => {
    const word = make('span', {}, 'now');
    const button = make('button', { id: 'pay' }, 'Pay ', word);
    expect(pressableAt(real(word))).toBe(button);
    expect(tellOf(real(word))).toMatchObject({ kind: '', names: ['pay'], isChoice: false });
  });
  test('is the outermost plain box that shows a hand, or what was hit when there is none', () => {
    const hand = { looks: { cursor: 'pointer' } };
    const word = makeWith(hand, 'span', {}, 'Pay now');
    const box = makeWith(hand, 'div', {}, word);
    make('main', {}, box);
    expect(pressableAt(real(word))).toBe(box);
    const plain = make('p', {}, 'Words');
    expect(pressableAt(real(plain))).toBe(plain);
  });
  test('names a pay button inside a larger control, and a frame nobody can look into', () => {
    const card = make('label', {}, 'Card', make('button', {}, 'Pay ₹1,299'));
    expect(tellOf(real(card)).holds).toEqual(['Pay ₹1,299']);
    expect(tellOf(real(make('button', {}, make('iframe')))).holds).toEqual(['a frame']);
    expect(tellOf(real(make('iframe'))).holds).toEqual(['a frame']);
  });
  test('names what a closed part holds, and a closed part nobody could look into', () => {
    const attach = SmallElement.prototype as unknown as { attachShadow: (init: ShadowRootInit) => unknown };
    attach.attachShadow = ({ mode }) => Object.assign(make('section', {}, make('button', {}, 'Pay ₹1,299')), { mode });
    watchClosedParts({ Element: SmallElement } as unknown as Window & typeof globalThis);
    const [hidden, open] = [make('div'), make('div')];
    real(hidden).attachShadow({ mode: 'closed' });
    real(open).attachShadow({ mode: 'open' });
    expect(tellOf(real(hidden)).holds).toContain('Pay ₹1,299');
    expect(tellOf(real(open)).holds).toEqual([]);
    expect(tellOf(real(make('pay-box'))).holds).toEqual(['a closed part']);
    expect(tellOf(real(make('add-button', {}, 'Add to bag'))).holds).toEqual([]);
  });
  test('is a choice for boxes, lists and their labels, and not for buttons', () => {
    const label = make('label', {}, 'UPI');
    if (label instanceof SmallLabel) label.control = make('input', { type: 'radio' });
    const choices = [make('input', { type: 'radio' }), make('select'), make('div', { role: 'switch' }), label];
    const others = [make('button'), make('input', { type: 'submit' }), make('label', {}, 'Just words')];
    expect(choices.map(real).map(isChoice)).toEqual([true, true, true, true]);
    expect(others.map(real).map(isChoice)).toEqual([false, false, false]);
  });
});

describe('the last moment before a press', () => {
  const { win, send } = createWindow();
  const guard = installGuard(win);
  const input = (attributes: Record<string, string>, form: SmallElement | null) => {
    const field = make('input', attributes);
    if (field instanceof SmallInput) field.form = form;
    return field;
  };
  const payForm = make('form', {}, make('button', { type: 'button' }, 'Show'), make('button', {}, 'Pay now'));
  const saveForm = make('form', {}, make('button', { type: 'submit' }, 'Save address'));
  const looseForm = make('form', {}, make('button', { type: 'button' }, 'Place order'));
  const hit = make('b', {}, 'Pay now');
  make('button', {}, hit);

  test.each([
    ['a press on a pay button', new SmallEvent('pointerdown', hit)],
    ['a click a script makes', new SmallEvent('click', make('button', {}, 'Place order'))],
    ['Enter on a pay button', new SmallEvent('keydown', make('button', {}, 'Pay now'), { key: 'Enter' })],
    ['Enter in a field of a form that pays', new SmallEvent('keydown', input({}, payForm), { key: 'Enter' })],
    ['Enter where no button is marked for sending', new SmallEvent('keydown', input({}, looseForm), { key: 'Enter' })],
    ['sending a form that pays', new SmallEvent('submit', payForm)],
    [
      'sending with a button that pays',
      new SmallEvent('submit', saveForm, { submitter: make('button', {}, 'Pay now') }),
    ],
  ])('stops %s', (_, event) => expect(send(event)).toMatchObject({ isStopped: true, isPrevented: true }));

  test.each([
    ['an ordinary button', new SmallEvent('click', make('button', {}, 'Continue'))],
    ['another key', new SmallEvent('keydown', make('button', {}, 'Pay now'), { key: 'Tab' })],
    ['a space in a field', new SmallEvent('keydown', input({}, payForm), { key: ' ' })],
    ['Enter in a field without a form', new SmallEvent('keydown', input({}, null), { key: 'Enter' })],
    ['Enter in a form that saves', new SmallEvent('keydown', input({}, saveForm), { key: 'Enter' })],
    ['sending a form that saves', new SmallEvent('submit', saveForm)],
    ['something that is no element', new SmallEvent('click', page as unknown as SmallElement)],
    ['a form that is no element', new SmallEvent('submit', page as unknown as SmallElement)],
    ['a key on no element', new SmallEvent('keydown', page as unknown as SmallElement, { key: 'Enter' })],
  ])('lets %s through', (_, event) => expect(send(event)).toMatchObject({ isStopped: false, isPrevented: false }));

  test('names each thing it stopped once', () => expect(guard.stopped()).toEqual(['Pay now', 'Place order']));
});

describe('where an element stands', () => {
  const last = make('i');
  const main = make('main', {}, 'text', make('b'), make('p', {}, last));

  test('is told by its place among the elements around it', () => {
    expect(placeOf(real(last))).toEqual([0, 1, 0]);
    expect(placeOf(real(main))).toEqual([0]);
  });
  test('goes through a shadow root to its host', () => {
    const host = make('x-pay');
    make('main', {}, make('b'), host);
    const inside = make('button');
    inside.parentNode = new SmallShadow(host);
    expect(placeOf(real(inside))).toEqual([0, 1, -1, 0]);
  });
  test('goes through the frames around it, as far as they may be read', () => {
    const inner = new SmallDocument('https://pay.example.in/');
    const frame = make('iframe');
    make('main', {}, make('b'), frame);
    const button = make('button');
    button.ownerDocument = inner;
    inner.defaultView = { frameElement: frame };
    expect(standingOf(real(button))).toEqual({ way: [[0, 1], [0]], page: 'https://pay.example.in/' });
    inner.defaultView = {
      get frameElement(): never {
        throw new Error('another site');
      },
    };
    expect(standingOf(real(button))).toEqual({ way: [[0]], page: 'https://pay.example.in/' });
  });
});

describe('the room of a frame', () => {
  const FULL = { x: 0, y: 0, w: 1000, h: 800 };
  const frameIn = (around: ConstructorParameters<typeof SmallElement>[2], own = {}) => {
    const frame = makeWith({ box: { x: 200.4, y: 100, w: 400, h: 500 }, ...own }, 'iframe');
    const price = make('p');
    return { frame, price, over: makeWith(around, 'div', {}, price, frame) };
  };
  const parts = ({ price }: { price: SmallElement }) =>
    new Map([
      ['o1.r1', real(price)],
      ['o1.r2', real(make('p'))],
    ]);

  test('knows the window that covers the page, and what else is in it', () => {
    const room = frameIn({ looks: { position: 'fixed' }, box: FULL });
    expect(roomOf(real(room.frame), parts(room))).toMatchObject({
      ...{ rect: { x: 201, y: 101, w: 400, h: 500 }, isShown: true, isOpen: false, over: ['o1.r1'] },
    });
  });
  test('is beside the page when nothing is laid over it', () => {
    const small = frameIn({ looks: { position: 'fixed' }, box: { ...FULL, h: 100 } });
    expect(roomOf(real(small.frame), parts(small)).over).toBeNull();
    const inFlow = frameIn({ box: FULL });
    expect(roomOf(real(inFlow.frame), parts(inFlow)).over).toBeNull();
  });
  test('can be open to the page around it, hidden, or closed with an error', () => {
    const open = frameIn({}, { inside: new SmallDocument() });
    expect(roomOf(real(open.frame), new Map()).isOpen).toBe(true);
    const hidden = frameIn({}, { looks: { isHidden: true } });
    expect(roomOf(real(hidden.frame), new Map()).isShown).toBe(false);
    const { frame } = frameIn({});
    Object.defineProperty(frame, 'contentDocument', {
      get: () => {
        throw new Error('another site');
      },
    });
    expect(roomOf(real(frame), new Map()).isOpen).toBe(false);
  });
});

describe('the helper that is put into every page', async () => {
  const add = make('button', {}, 'Add');
  const size = makeWith({ looks: { isHidden: true } }, 'input', { type: 'radio' });
  if (size instanceof SmallInput) size.labels = [make('label', {}, 'M')];
  const loose = make('button', {}, 'Help');
  const yes = make('button', {}, 'Join');
  const elements = new Map([
    ['o1.c1', add],
    ['o1.i1', make('li', {}, add)],
    ['o1.r1', make('p', {}, size)],
    ['o1.d1', make('div', {}, yes)],
  ]);
  const seen = {
    ...{
      title: 'Shop',
      controls: [{ id: 'o1.c1', text: 'Add', kind: 'next' }],
      dialogs: [{ id: 'o1.d1', text: 'Join us' }],
    },
    ...{
      items: [{ id: 'o1.i1', title: 'Kurta' }],
      rows: [
        { id: 'o1.r1', label: 'Size' },
        { id: 'gone', label: '' },
      ],
    },
  };
  const { win } = createWindow();
  Object.assign(win, {
    straightAudit: { snapshot: () => seen, elementOf: (id: string) => elements.get(id) ?? null },
  });
  Object.assign(globalThis, { window: win });
  await import('../src/page/helper.ts');
  const { straightAuditRunner: helper } = globalThis as unknown as { straightAuditRunner: Helper };

  test('says nothing of the surroundings before it has looked', () =>
    expect(helper.describe(real(add))).toMatchObject({ kind: '', recorded: '', around: null }));
  test('describes a control by what the last look recorded', () => {
    expect(helper.look({ seq: 0, visit: 'v1', at: '', typed: [], touched: [], actions: [] })).toBe(seen);
    expect(helper.describe(real(add))).toMatchObject({ kind: 'next', recorded: 'Add', around: 'Kurta' });
    expect(helper.describe(real(yes))).toMatchObject({ around: 'Join us', isBehindLabel: false });
    expect(helper.describe(real(size))).toMatchObject({ around: 'Size', isBehindLabel: true });
    expect(helper.describe(real(loose))).toMatchObject({ around: null });
  });
  test('says where parts stand, and nothing for a part that has gone', () =>
    expect(helper.standingOf(['o1.c1', 'gone'])).toMatchObject([{ way: [[0, 0]] }, null]));
  test('knows the parts of the last look by their elements', () =>
    expect(helper.roomOf(real(make('iframe'))).over).toBeNull());
  test('cannot be put there twice', () =>
    expect(Object.getOwnPropertyDescriptor(globalThis, 'straightAuditRunner')?.writable).toBe(false));
});
