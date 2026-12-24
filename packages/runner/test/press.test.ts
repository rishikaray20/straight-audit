// Finding the one control a step names, and using it. The page is made by hand, so each odd case is one line.
import type { ReplayStep, Target } from '@straight-audit/core';
import type { Frame, Locator } from 'playwright';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { GUEST } from '../bench/lab/play-case.ts';
import type { Described } from '../src/page/api.ts';
import type { Aimed } from '../src/replay/press.ts';
import { make, makeWith, type SmallElement, SmallInput, SmallSelect, standInPage } from './small-page.ts';

standInPage();
const { findControl } = await import('../src/replay/find.ts');
const { activate } = await import('../src/replay/press.ts');

const isSeen = (element: SmallElement) => element.checkVisibility();

/** What Playwright offers of a set of elements, as far as the runner uses it. Everything done is kept in the log. */
const locate = (elements: readonly SmallElement[], log: string[] = []): Locator => {
  const [first] = elements;
  const did = (what: string) => async (value?: unknown) => {
    log.push(value === undefined ? what : `${what} ${JSON.stringify(value)}`);
  };
  const locator = {
    elements,
    filter: () => locate(elements.filter(isSeen), log),
    and: (other: { elements: readonly SmallElement[] }) =>
      locate(
        elements.filter((element) => other.elements.includes(element)),
        log,
      ),
    count: async () => elements.length,
    evaluate: async (ask: (element: SmallElement | undefined) => unknown) => ask(first),
    evaluateHandle: async (ask: (element: SmallElement | undefined) => SmallElement) => {
      const element = ask(first);
      return { asElement: () => ({ click: did(`click ${element.tag}`) }) };
    },
    ...{ click: did('click'), press: did('press'), pressSequentially: did('type'), selectOption: did('select') },
  };
  return locator as unknown as Locator;
};

const frameWith = (elements: readonly SmallElement[]): Frame => {
  const byText = (text: string) => elements.filter(({ textContent }) => textContent === text);
  const frame = {
    getByRole: (role: string, { name }: { name: string }) => locate(byText(name).filter(({ tag }) => tag === role)),
    getByText: (text: string) => locate(byText(text)),
    locator: (path: string) => {
      if (path === 'css=!') throw new Error('this is no selector');
      return locate(elements.filter((element) => element.matches(path.slice(4))));
    },
  };
  return frame as unknown as Frame;
};
const target = (over: Partial<Target>): Target => ({ role: '', name: '', text: '', css: '', ...over });

describe('finding a control', () => {
  const add = make('button', { 'data-at': 'top' }, 'Add');
  const more = make('button', { 'data-at': 'bottom' }, 'Add');
  const hidden = makeWith({ looks: { isHidden: true } }, 'input', { name: 'size' });
  const bare = makeWith({ looks: { isHidden: true } }, 'input', { name: 'bare' });
  if (hidden instanceof SmallInput) hidden.labels = [make('label', {}, 'M')];
  const words = make('p', {}, 'Continue');
  const frame = frameWith([add, more, hidden, bare, words]);
  const by = async (over: Partial<Target>) => (await findControl([frame], target(over)))?.by ?? null;

  test.each([
    ['its role and name', { role: 'p', name: 'Continue', text: 'Continue' }, 'name'],
    ['its words, when no role fits', { role: 'button', name: 'Continue', text: 'Continue' }, 'text'],
    ['its path, when nothing else fits', { role: 'button', name: 'Buy', text: 'Buy', css: 'p' }, 'path'],
    ['two of one name, told apart by the path', { role: 'button', name: 'Add', css: '[data-at="top"]' }, 'name'],
    ['two of one name, and nothing to tell them apart', { role: 'button', name: 'Add' }, null],
    ['two of one name, and a path to neither', { role: 'button', name: 'Add', css: 'i' }, null],
    ['a hidden box with a label', { css: '[name="size"]' }, 'path'],
    ['a hidden box without one', { css: '[name="bare"]' }, null],
    ['a path that is no selector', { role: 'Not A Role', name: 'Add', css: '!' }, null],
    ['no name at all', {}, null],
  ] as const)('%s', async (_, over, expected) => {
    // A path that cannot be read finds nothing. It does not end the run.
    const asked = by(over).catch(() => null);
    expect(await asked).toBe(expected);
  });
  test('looks in the frame the shopper is in before the others', async () => {
    const other = frameWith([make('p', {}, 'Continue')]);
    const found = await findControl([frameWith([]), other, frame], target({ text: 'Continue' }));
    expect(found?.frame).toBe(other);
    expect(await findControl([], target({ text: 'Continue' }))).toBeNull();
  });
});

describe('using a control', () => {
  const told: Described = {
    ...{ kind: 'other', words: ['Go on'], names: [], isChoice: false, holds: [], isAtPayment: false },
    ...{ recorded: '', around: null, isBehindLabel: false },
  };
  const step = (does: Aimed['do']): Aimed =>
    ({ do: does, target: target({}), option: 'Rajasthan', guest: 'state' }) as unknown as Exclude<
      ReplayStep,
      { do: 'open' }
    >;
  let stopped: (string[] | Error)[] = [];
  beforeEach(() => {
    stopped = [];
  });

  const use = async (element: SmallElement, does: Aimed['do'], over: Partial<Described> = {}) => {
    const log: string[] = [];
    vi.stubGlobal('straightAuditRunner', { describe: () => ({ ...told, ...over }) });
    const frame = {
      evaluate: async () => {
        const next = stopped.shift() ?? [];
        if (next instanceof Error) throw next;
        return next;
      },
    } as unknown as Frame;
    return { log, pressed: await activate({ control: locate([element], log), frame, by: 'name' }, step(does), GUEST) };
  };
  const box = (checked: boolean) => makeWith({ checked }, 'input', { type: 'checkbox' });
  const list = new SmallSelect('select', {}, {}, []);

  test('is never done when it pays', async () => {
    const { log, pressed } = await use(make('button'), 'click', { words: ['Pay now'] });
    expect(pressed).toEqual({ done: false, refused: 'Pay now' });
    expect(log).toEqual([]);
  });
  test('is reported as refused when the page made it pay at the last moment', async () => {
    stopped = [['Pay now'], ['Pay now', 'Place order']];
    expect((await use(make('button'), 'click')).pressed).toEqual({ done: false, refused: 'Place order' });
  });
  test('ends well when the press led to another page', async () => {
    stopped = [[], new Error('the page has gone')];
    expect((await use(make('button'), 'click')).pressed).toMatchObject({ done: true, isOn: null });
  });
  test('types with real keys over whatever was there', async () => {
    const { log } = await use(make('input'), 'fill');
    expect(log).toEqual(['click', 'press "ControlOrMeta+a"', 'press "Delete"', 'type "Rajasthan"']);
  });
  test.each(['fill', 'choose'] as const)('picks a line of a list to %s it', async (does) => {
    expect((await use(list, does)).log).toEqual(['select {"label":"Rajasthan"}']);
  });
  test('presses the label when the box itself cannot be seen', async () => {
    const labelled = make('input', { type: 'radio' });
    if (labelled instanceof SmallInput) labelled.labels = [make('label')];
    expect((await use(labelled, 'choose', { isBehindLabel: true })).log).toEqual(['click label']);
    expect((await use(make('input'), 'choose', { isBehindLabel: true })).log).toEqual(['click input']);
  });
  test('leaves a box alone that is already without its tick', async () => {
    expect((await use(box(false), 'untick')).log).toEqual([]);
    expect((await use(box(true), 'untick')).log).toEqual(['click']);
  });
  test('tells if a choice is on, in the ways a page can say so', async () => {
    const isOn = async (element: SmallElement) => {
      const { pressed } = await use(element, 'click', { isChoice: true });
      return pressed.done ? pressed.isOn : 'refused';
    };
    expect(await isOn(box(true))).toBe(true);
    expect(await isOn(make('div', { 'aria-checked': 'false' }))).toBe(false);
    expect(await isOn(make('div', { 'aria-selected': 'true' }))).toBe(true);
    expect(await isOn(make('div'))).toBeNull();
  });
});
