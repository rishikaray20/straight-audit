import { describe, expect, test, vi } from 'vitest';
import { createChoices, type PanelDesk } from '../src/panel/choices.ts';
import { type PanelFacts, present } from '../src/panel/present.ts';
import { type Outcome, type Recording, startRecording } from '../src/recording/state.ts';
import { PAY, SHOP, TAB } from './fake-host.ts';

const START = startRecording({ id: 'j-a', tab: TAB, window: 1, site: SHOP, startedAt: '2026-12-23T10:00:00.000Z' });
const while_ = (input: Partial<Recording>) => ({ recording: { ...START, ...input } });
const over = (input: Partial<Outcome>) => ({
  outcome: { at: 'finished' as const, tab: TAB, book: 'j-a', found: 0, eyes: 0, tested: 9, loose: 4, ...input },
});
const facts = (input: Partial<PanelFacts> = {}): PanelFacts => ({
  ...{ recording: null, outcome: null, pressed: null, wantsToRecord: false, stops: [] },
  tab: { id: TAB, address: `${SHOP}/kurta` },
  ...input,
});
const frame = { origin: PAY, about: 'frame' as const };
const site = { origin: PAY, about: 'site' as const };
const wants = { wantsToRecord: true };
const unknown = { id: TAB, address: undefined };
const pressed = { tab: TAB, at: '2026-12-23T10:00:00.000Z' };

describe('the panel shows', () => {
  test.each<[string, Partial<PanelFacts>, object]>([
    ['its first page', {}, { at: 'first' }],
    ['which site it would record', wants, { at: 'ask', site: SHOP }],
    ['that a press is needed to learn the site', { ...wants, tab: unknown }, { at: 'toolbar' }],
    ['that no extension may read this page', { ...wants, tab: unknown, pressed }, { at: 'unsupported' }],
    [
      'the same for a page of the browser',
      { ...wants, tab: { id: 2, address: 'chrome://version' } },
      { at: 'unsupported' },
    ],
    ['the same without a tab', { ...wants, tab: null }, { at: 'unsupported' }],
    ['how far the recording is', while_({ count: 3 }), { at: 'recording', site: SHOP, count: 3 }],
    ['a question about a frame', while_({ ask: frame }), { at: 'frame', site: PAY }],
    ['a question about a site', while_({ ask: site }), { at: 'ask', site: PAY }],
    ['that a picture needs a press', while_({ needsClick: true }), { at: 'toolbar' }],
    ['to stop, before any question', while_({ atPay: true, ask: frame, needsClick: true }), { at: 'stop' }],
    ['that something went wrong, before that', while_({ failed: true, atPay: true }), { at: 'error' }],
    ['that it is finishing, before all', while_({ phase: 'finishing', failed: true }), { at: 'finishing' }],
    ['what was found', over({ found: 3 }), { at: 'finished', found: 3, loose: 4 }],
    ['a result that needs eyes', over({ eyes: 1 }), { at: 'finished', found: 0 }],
    ['that nothing was found', over({}), { at: 'nothing', tested: 9, loose: 4 }],
    ['that it was too short', over({ at: 'short' }), { at: 'short' }],
    ['that there was no room', over({ at: 'full' }), { at: 'full' }],
  ])('%s', (_, input, state) => {
    expect(present(facts(input))).toMatchObject(state);
  });
});

const deskWith = (input: Partial<PanelFacts>, isAllowed = true) => {
  const desk = {
    facts: () => ({ ...facts(input), window: 3 }),
    ask: vi.fn(async () => undefined),
    permit: vi.fn(async () => isAllowed),
    wish: vi.fn(),
    openReport: vi.fn(async () => undefined),
    openLibrary: vi.fn(async () => undefined),
  } satisfies PanelDesk;
  return { desk, choices: createChoices(desk) };
};
const settled = () => new Promise((resolve) => setImmediate(resolve));

describe('the buttons', () => {
  test('Record asks first, and starts only after a yes in the browser', async () => {
    const { desk, choices } = deskWith(wants);
    choices.onRecord();
    await settled();
    expect(desk.wish).toHaveBeenCalledWith(true);
    choices.onAllow();
    // In the press itself, or the browser refuses to ask.
    expect(desk.permit).toHaveBeenCalledWith(SHOP);
    await settled();
    expect(desk.ask).toHaveBeenCalledExactlyOnceWith({ ask: 'start', tab: TAB, window: 3, site: SHOP });
    expect(desk.wish).toHaveBeenLastCalledWith(false);
  });

  test('a no in the browser starts nothing', async () => {
    const { desk, choices } = deskWith(wants, false);
    choices.onAllow();
    await settled();
    expect(desk.ask).not.toHaveBeenCalled();
    choices.onNotNow();
    expect(desk.wish).toHaveBeenLastCalledWith(false);
  });

  test.each([
    [true, 'allow'],
    [false, 'refuse'],
  ])('an answer of %s about a frame is passed on as "%s"', async (isAllowed, ask) => {
    const { desk, choices } = deskWith(while_({ ask: frame }), isAllowed);
    choices.onAllow();
    await settled();
    expect(desk.permit).toHaveBeenCalledWith(PAY);
    expect(desk.ask).toHaveBeenCalledExactlyOnceWith({ ask });
  });

  test('a question that is gone is not asked of the browser', async () => {
    const { desk, choices } = deskWith(while_({}));
    choices.onAllow();
    choices.onNotNow();
    await settled();
    expect(desk.permit).not.toHaveBeenCalled();
    expect(desk.ask).toHaveBeenCalledExactlyOnceWith({ ask: 'refuse' });
  });

  test('the others say what they do', async () => {
    const { desk, choices } = deskWith(while_({}));
    choices.onFinish();
    choices.onDiscard();
    choices.onGoOn();
    choices.onLibrary();
    await settled();
    expect(desk.ask.mock.calls).toEqual([[{ ask: 'finish' }], [{ ask: 'discard' }], [{ ask: 'goOn' }]]);
    expect(desk.openLibrary).toHaveBeenCalledOnce();
  });

  test('a result makes room once it is opened or put aside', async () => {
    const { desk, choices } = deskWith(over({ found: 1 }));
    choices.onOpenReport();
    choices.onRecord();
    choices.onLibrary();
    await settled();
    expect(desk.openReport).toHaveBeenCalledWith('j-a');
    expect(desk.ask.mock.calls).toEqual([[{ ask: 'dismiss' }], [{ ask: 'dismiss' }], [{ ask: 'dismiss' }]]);
  });
});
