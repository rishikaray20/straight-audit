import type { Paise } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Panel, type PanelActions, type PanelState } from '../../src/panel/index.ts';
import type { JourneyMark, JourneyStop } from '../../src/report/index.ts';
import { HOSTILE, LONG_WORD } from '../fixtures/journey.ts';
import { NO_ACTIONS, PANEL_STATES, STOPS } from '../fixtures/panel.ts';
import { findProblems } from '../layout/inspect.ts';
import {
  accessProblems,
  clear,
  drawn,
  find,
  findAll,
  LAPTOP,
  press,
  resize,
  SIZES,
  show,
  textOf,
  textsOf,
} from '../stage.ts';

const showPanel = (state: PanelState, actions: Partial<PanelActions> = {}) =>
  show(<Panel state={state} actions={{ ...NO_ACTIONS, ...actions }} />);

const mark = (id: string, input: Partial<JourneyMark> = {}): JourneyMark => ({
  id,
  strength: 'found',
  amount: null,
  label: `Thing ${id}`,
  by: 'Put there by fees.js.',
  ...input,
});
const stop = (at: string, total: number, marks: readonly JourneyMark[] = []): JourneyStop => ({
  at,
  stage: 'cart',
  total: total as Paise,
  marks,
});

afterEach(async () => {
  clear();
  await resize(...LAPTOP);
});

describe('every state', () => {
  const CASES = Object.entries(PANEL_STATES).flatMap(([name, state]) =>
    SIZES.map(([width, height]) => ({ name, state, width, height })),
  );
  test.each(CASES)('$name can be read, reached and fits at $width', async ({ state, width, height }) => {
    await resize(width, height);
    showPanel(state);
    await drawn();
    expect(findProblems()).toEqual([]);
    expect(findAll('h1')).toHaveLength(1);
    expect(await accessProblems()).toEqual([]);
  });
  test.each([
    ['first', 'panel.first.title', ['panel.record', 'panel.library']],
    ['stop', 'panel.stop.title', ['panel.finish']],
    ['finishing', 'panel.finishing', []],
    ['short', 'panel.short.title', ['panel.record']],
    ['full', 'panel.full.title', ['panel.library']],
    ['toolbar', 'panel.toolbar.title', []],
    ['unsupported', 'panel.unsupported.title', []],
    ['error', 'panel.error.title', ['panel.finish', 'panel.goOn']],
  ] as const)('%s says what is going on and offers only what can be done', (name, title, actions) => {
    showPanel(PANEL_STATES[name] ?? { at: 'first' });
    expect(textOf('h1')).toBe(say(title));
    expect(textsOf('.panel button')).toEqual(actions.map((key) => say(key)));
  });
  test('has at most one main action', () => {
    for (const state of Object.values(PANEL_STATES)) {
      showPanel(state);
      expect(findAll('.primary').length).toBeLessThanOrEqual(1);
    }
  });
});

describe('asking for permission', () => {
  test('gives "Not now" the size, colour and weight of "Allow"', () => {
    showPanel({ at: 'ask', site: 'https://shop.example.in' });
    const looks = findAll('.even button').map((button) => {
      const { color, backgroundColor, fontSize, fontWeight, boxShadow, opacity } = getComputedStyle(button);
      return { color, backgroundColor, fontSize, fontWeight, boxShadow, opacity, width: button.offsetWidth };
    });
    expect(looks).toHaveLength(2);
    expect(looks[0]).toEqual(looks[1]);
    expect(find('.even button').offsetHeight).toBe(findAll('.even button')[1]?.offsetHeight);
  });
  test('names the site in words and passes on both answers', () => {
    const onAllow = vi.fn();
    const onNotNow = vi.fn();
    showPanel({ at: 'frame', site: 'https://pay.example.com' }, { onAllow, onNotNow });
    expect(textOf('h1')).toContain('pay.example.com');
    press('Allow pay.example.com');
    press('Not now');
    expect(onAllow).toHaveBeenCalledOnce();
    expect(onNotNow).toHaveBeenCalledOnce();
  });
});

describe('actions', () => {
  test('each button calls its own', () => {
    const calls: string[] = [];
    const names = Object.keys(NO_ACTIONS);
    const actions = Object.fromEntries(names.map((name) => [name, () => calls.push(name)]));
    const pressAll = (state: PanelState) => {
      showPanel(state, actions);
      for (const button of findAll('.panel button')) button.click();
    };
    pressAll({ at: 'first' });
    pressAll({ at: 'recording', site: 'https://shop.example.in', count: 1, stops: STOPS });
    pressAll({ at: 'error' });
    pressAll({ at: 'finished', found: 1, loose: 1, stops: STOPS });
    expect(calls).toEqual([
      'onRecord',
      'onLibrary',
      'onFinish',
      'onDiscard',
      'onFinish',
      'onGoOn',
      'onOpenReport',
      'onLibrary',
    ]);
  });
});

describe('the thread', () => {
  const recording = (stops: readonly JourneyStop[]): PanelState => ({
    at: 'recording',
    site: 'https://shop.example.in',
    count: stops.length,
    stops,
  });

  test('shows the last price that was read', () => {
    showPanel(recording([stop('o1', 129_900), { ...stop('o2', 0), total: null }]));
    expect(textOf('.panel-price')).toContain('\u20b91,299');
  });
  test('says how many earlier steps and further findings are left out', () => {
    const many = Array.from({ length: 6 }, (_, index) => mark(`m${index}`, { amount: (index * 100) as Paise }));
    const stops = Array.from({ length: 9 }, (_, index) => stop(`o${index + 1}`, 100_000));
    showPanel(recording([...stops, stop('o10', 100_000, many)]));
    expect(textOf('.hang-earlier')).toBe(say('panel.earlier', { count: 4 }));
    expect(textOf('.hang-more')).toBe(say('panel.more', { count: 2 }));
    expect(textsOf('.hang-label')).toEqual(['Thing m2', 'Thing m3', 'Thing m4', 'Thing m5']);
  });
  test('uses the singular for one', () => {
    const five = Array.from({ length: 5 }, (_, index) => mark(`m${index}`));
    const stops = Array.from({ length: 7 }, (_, index) => stop(`o${index + 1}`, 100_000, five));
    showPanel(recording(stops));
    expect(textOf('.hang-earlier')).toBe(say('panel.earlier.one'));
    expect(textOf('.hang-more')).toBe(say('panel.more.one'));
  });
  test('keeps the newest step in sight', async () => {
    await resize(360, 500);
    showPanel(recording(STOPS));
    await drawn();
    const room = find('.hang-room');
    expect(room.scrollTop + room.clientHeight).toBeCloseTo(room.scrollHeight, -1);
  });
  test('moves to a new price and comes to rest there', async () => {
    const cordFor = async (stops: readonly JourneyStop[]) => {
      showPanel(recording(stops));
      await drawn();
      return find('.hang-cord').innerHTML;
    };
    const atRest = await cordFor(STOPS.slice(0, 2));
    clear();
    const before = await cordFor(STOPS.slice(0, 1));
    showPanel(recording(STOPS.slice(0, 2)));
    const moving = find('.hang-cord').innerHTML;
    expect(moving).not.toBe(before);
    expect(moving).not.toBe(atRest);
    await vi.waitUntil(() => find('.hang-cord').innerHTML === atRest, { timeout: 5000 });
  });
  test('stays in its own column when the price falls', async () => {
    showPanel(recording([stop('o1', 500_000), stop('o2', 90_000, [mark('m1', { amount: -410_000 as Paise })])]));
    await drawn();
    expect(findProblems()).toEqual([]);
  });
});

describe('words from a page', () => {
  test('are shown as text and never widen the panel', async () => {
    await resize(360, 780);
    const marks = [mark('m1', { label: HOSTILE, by: LONG_WORD, amount: 999_999_999 as Paise })];
    showPanel({
      at: 'recording',
      site: `https://${'very-long-'.repeat(12)}.example.com`,
      count: 1,
      stops: [stop('o1', 1, marks)],
    });
    await drawn();
    expect(textOf('.hang-label')).toBe(HOSTILE);
    expect(findAll('img')).toHaveLength(0);
    expect(findProblems()).toEqual([]);
  });
});
