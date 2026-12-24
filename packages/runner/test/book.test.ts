// The notebook of a journey, and the look that decides what is worth a page in it.
import type { Observation, Target } from '@straight-audit/core';
import { OBSERVATION_LIMIT } from '@straight-audit/core';
import { makeObservation, PAGE, rupees, scriptOrigin } from '@straight-audit/core/fixtures';
import { describe, expect, test } from 'vitest';
import { sha256 } from '../src/hash.ts';
import type { Described } from '../src/page/api.ts';
import { bind, createBook } from '../src/replay/book.ts';
import type { Look } from '../src/replay/look.ts';
import type { Aimed, Pressed } from '../src/replay/press.ts';
import type { Tab } from '../src/replay/tab.ts';
import { BARE, type Recording, watchTab } from '../src/replay/watcher.ts';

const AT = '2026-12-23T10:00:00.000Z';
const target: Target = { role: 'radio', name: 'M', text: 'M', css: '#m' };
const told = (over: Partial<Described> = {}): Described => ({
  ...{
    kind: 'radio',
    words: ['M'],
    names: [],
    isChoice: true,
    holds: [],
    isAtPayment: false,
    recorded: 'M',
    around: 'Kurta',
    isBehindLabel: false,
  },
  ...over,
});
type Done = Extract<Pressed, { done: true }>;
const done = (over: Partial<Described> = {}, isOn: boolean | null = true): Done => ({
  done: true,
  told: told(over),
  isOn,
});

const page = (seq: number, label: string): Observation =>
  makeObservation(seq, 'cart', { rows: [{ label, amount: rupees(100), origin: PAGE }] });

/** A tab that shows one prepared page after the other, a new one whenever its name changes. */
const tabWith = (pages: readonly string[], asked: Parameters<Tab['look']>[0][] = []) => {
  let shown = -1;
  const tab = {
    view: async () => {
      shown = Math.min(shown + 1, pages.length - 1);
      return pages[shown] ?? '';
    },
    look: async (input: Parameters<Tab['look']>[0]): Promise<Look> => {
      asked.push(input);
      const seen = { ...page(input.seq, pages[shown]?.replace(/ again$/, '') ?? ''), actions: [...input.actions] };
      return { seen, parts: [] };
    },
  };
  return tab as unknown as Tab;
};
const watch = (tab: Tab, recording: Recording = BARE) =>
  watchTab({ tab, visit: 'v1', now: () => AT, recording, book: createBook('purchase', sha256) });

describe('looking at a page', () => {
  test('writes down what is new and passes over what is not', async () => {
    const asked: Parameters<Tab['look']>[0][] = [];
    const watcher = watch(tabWith(['A', 'A', 'A again', 'B'], asked));
    for (let step = 0; step < 4; step += 1) await watcher.look(step);
    // The second look saw no change at all, and the third a change that shows nothing new.
    expect(asked).toHaveLength(3);
    expect(watcher.book.kept().map(({ played, observation }) => [played, observation.rows[0]?.label])).toEqual([
      [0, 'A'],
      [3, 'B'],
    ]);
  });
  test('names the script when the browser knows it, and keeps the picture with its hash', async () => {
    const recording: Recording = {
      origins: async ({ seen }) => new Map([[seen.rows[0]?.id ?? '', scriptOrigin('fees.js')]]),
      picture: async () => ({ webp: 'AAAA', w: 9, h: 9, areas: [], scale: 1 }),
    };
    const watcher = watch(tabWith(['A']), recording);
    await watcher.look(1);
    const [kept] = watcher.book.kept();
    expect(kept?.observation.rows[0]?.origin).toEqual(scriptOrigin('fees.js'));
    expect(kept?.observation.shot).toMatchObject({ id: 's1', hash: await sha256('AAAA') });
    expect(watcher.book.shots()).toEqual([{ id: 's1', webp: 'AAAA' }]);
  });
  test('goes on without a picture when none could be taken', async () => {
    const recording: Recording = { ...BARE, picture: () => Promise.reject(new Error('the page cannot be read')) };
    const watcher = watch(tabWith(['A']), recording);
    await watcher.look(1);
    expect(watcher.book.kept()[0]?.observation.shot).toBeUndefined();
  });
});

describe('what the shopper did', () => {
  const STEPS: readonly (readonly [string, Aimed, Done, object])[] = [
    ['a choice', { do: 'choose', target, option: 'M' }, done(), { did: 'choose', about: 'Kurta' }],
    ['a tick is a choice too', { do: 'click', target }, done(), { did: 'choose' }],
    ['a second click takes the tick away', { do: 'click', target }, done({}, false), { did: 'untick' }],
    ['an ordinary click', { do: 'click', target }, done({ isChoice: false }, null), { did: 'click' }],
    ['typing, without what was typed', { do: 'fill', target, guest: 'name' }, done(), { did: 'type' }],
    [
      'closing a request',
      { do: 'dismiss', target },
      done({ around: 'Join the club' }),
      { did: 'dismiss', about: 'Join the club' },
    ],
    [
      'a line picked from a list',
      { do: 'choose', target: { ...target, role: 'combobox' }, option: 'Large' },
      done(),
      { about: 'Large' },
    ],
  ];
  test.each(STEPS)('%s', async (_, step, pressed, action) => {
    const asked: Parameters<Tab['look']>[0][] = [];
    const watcher = watch(tabWith(['A'], asked));
    watcher.note(step, 'name', pressed);
    await watcher.look(1);
    expect(asked[0]?.actions).toMatchObject([{ id: 'o1.a1', at: AT, ...action }]);
  });
  test('is told in the words of the page when the control was found by its path', async () => {
    const asked: Parameters<Tab['look']>[0][] = [];
    const watcher = watch(tabWith(['A'], asked));
    watcher.type('Asha Verma');
    watcher.note({ do: 'click', target }, 'path', done({ recorded: 'Large' }));
    await watcher.look(1);
    expect(asked[0]).toMatchObject({ typed: ['Asha Verma'], touched: ['Large'] });
    expect(asked[0]?.actions[0]?.target).toEqual({ ...target, name: 'Large', text: 'Large' });
  });
  test('belongs to one step only', async () => {
    const asked: Parameters<Tab['look']>[0][] = [];
    const watcher = watch(tabWith(['A', 'B'], asked));
    watcher.arrive();
    await watcher.look(1);
    await watcher.look(2);
    expect(asked.map(({ actions }) => actions.length)).toEqual([1, 0]);
  });
});

test('a full book takes nothing more, and a journey that was stopped is not called finished', async () => {
  const book = createBook('cancel', sha256);
  for (let seq = 0; seq < OBSERVATION_LIMIT; seq += 1) await book.keep(page(seq, String(seq)), null, seq);
  expect(book.isFull()).toBe(true);
  expect(book.isNews(page(60, 'more'))).toBe(false);
  const cover = { id: 'j1', purpose: 'cancel', site: 'http://localhost:4600', startedAt: AT } as const;
  expect(bind({ ...cover, finishedAt: null }, book.kept(), []).finished).toBeNull();
  expect(bind({ ...cover, finishedAt: AT }, book.kept(), []).finished).toEqual({ at: AT, observations: 60 });
});

test('pictures of the other journeys carry the name of theirs', async () => {
  const book = createBook('cancel', sha256);
  await book.keep(page(0, 'A'), { webp: 'AAAA', w: 1, h: 1, areas: [], scale: 1 }, 1);
  expect(book.shots()[0]?.id).toBe('cancel:s1');
});
