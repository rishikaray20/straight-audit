import {
  type Assessment,
  type Change,
  type Finding,
  type PackData,
  type Paise,
  type Shot,
  STAGES,
  type VerifyResult,
} from '@straight-audit/core';
import { inLine, say, sayFinding } from '@straight-audit/core/copy';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { makeJourney } from '../../../core/test/fixtures/build.ts';
import { Report, type ReportProps } from '../../src/report/index.ts';
import { CHANGES, emptyReport, FINDINGS, HOSTILE, LONG_WORD, richReport, type Shown } from '../fixtures/journey.ts';
import { drawShots } from '../fixtures/shots.ts';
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

let lastSeal = 0;
/** What a reader did with one pack is kept by its seal, so each test has a pack of its own. */
const withOwnSeal = (pack: PackData): PackData => {
  lastSeal += 1;
  return { ...pack, seal: lastSeal.toString(16).padStart(64, '0') };
};

const showReport = async (shown: Shown, input: Partial<ReportProps> = {}) => {
  const props: ReportProps = {
    ...shown,
    pack: withOwnSeal(shown.pack),
    shots: drawShots(shown.dossier.purchase?.observations ?? []),
    ...input,
  };
  show(<Report {...props} />);
  await drawn();
  return props;
};
const openAll = async () => {
  for (const details of findAll<HTMLDetailsElement>('details')) details.open = true;
  await drawn();
};
const findingWith = (input: Partial<Finding>): readonly Finding[] => FINDINGS.map((item) => ({ ...item, ...input }));

afterEach(async () => {
  clear();
  await resize(...LAPTOP);
});

describe('with findings', () => {
  test.each(SIZES)('can be read, reached and fits at %i by %i', async (width, height) => {
    await resize(width, height);
    await showReport(richReport(), { onAnswer: vi.fn(), onCheck: vi.fn() });
    await openAll();
    expect(findProblems()).toEqual([]);
    expect(await accessProblems()).toEqual([]);
  });
  test('has one place for each of the 13 patterns, in the order of the verdicts', async () => {
    const { assessment } = await showReport(richReport());
    expect(findAll('.entry, .group .line')).toHaveLength(13);
    expect(assessment.sections).toHaveLength(13);
    expect(findAll('.group').map(({ dataset }) => dataset.verdict)).toEqual([
      'found',
      'needs-eyes',
      'straight',
      'loose-end',
    ]);
  });
  test('says what happened to the price', async () => {
    await showReport(richReport());
    expect(textOf('h1')).toBe('What happened at localhost:4600');
    expect(textOf('.report-price')).toContain('\u20b91,430');
    expect(textOf('.report-added')).toBe('\u20b9131 was added after the product page.');
  });
  test('says for each finding what, who, how to check and on which records', async () => {
    await showReport(richReport());
    const fee = findAll('.finding').find((item) => item.textContent?.includes('\u20b929 Platform fee'));
    const words = fee?.textContent ?? '';
    expect(words).toContain('Put there by checkout-fees.js.');
    expect(words).toContain(say('report.howToCheck'));
    expect(words).toContain('Records o4.r3');
    expect(words).toContain(say('verdict.found'));
    expect(textsOf('.finding-says').sort()).toEqual(FINDINGS.map((finding) => sayFinding(finding)).sort());
  });
  test('names every script on the way to a finding, and says which are shared', async () => {
    await showReport(richReport());
    const [chain] = findAll('.finding .origin-chain').filter((list) => list.children.length === 2);
    expect(chain?.textContent).toContain('framework.js');
    expect(chain?.textContent).toContain(say('origin.library'));
    expect(chain?.textContent).toContain('http://localhost:4600/scripts/care-upsell.js');
  });
  test('gives each loose end the one thing that would tie it', async () => {
    await showReport(richReport());
    expect(textOf('[data-verdict="loose-end"]')).toContain(say('missing.subscribe-recorded'));
  });
  test('ends with a worksheet of what was tested, answered and is still loose', async () => {
    await showReport(richReport());
    const [tested, answered, loose] = findAll('.sheet-lists section');
    expect(tested?.querySelectorAll('li')).toHaveLength(10);
    expect(answered?.textContent).toContain('Yes. We reviewed every tag in our tag manager.');
    expect(loose?.querySelectorAll('li')).toHaveLength(2);
    expect(textOf('.report-foot')).toBe(say('app.footer'));
    expect(textsOf('.sheet-recorded li')).toEqual([
      'Buying, 4 steps, 23 December 2026.',
      'Cancelling, 2 steps, 23 December 2026.',
    ]);
  });
});

test('one step is written as one step', async () => {
  const { dossier, ...rest } = richReport();
  const { purchase } = dossier;
  if (!purchase) throw new Error('the fixture has a purchase');
  const one = { ...purchase, observations: purchase.observations.slice(0, 1) };
  await showReport({ ...rest, dossier: { purchase: one, answers: [] } });
  expect(textsOf('.sheet-recorded li')).toEqual(['Buying, one step, 23 December 2026.']);
});

describe('the mark of each verdict', () => {
  test('has a shape of its own and its word beside it', async () => {
    await showReport(richReport());
    const drawings = ['found', 'needs-eyes', 'straight', 'loose-end'].map(
      (verdict) => find(`[data-verdict="${verdict}"] .mark, [data-verdict="${verdict}"] svg`).innerHTML,
    );
    const shapes = drawings.map((drawing) => drawing.replace(/(class|fill|stroke)="[^"]*"/g, ''));
    expect(new Set(shapes).size).toBe(4);
    expect(textsOf('.finding-strength')).toEqual([
      ...Array.from({ length: 5 }, () => say('verdict.found')),
      ...Array.from({ length: 2 }, () => say('verdict.needs-eyes')),
    ]);
  });
});

describe('the thread on a phone', () => {
  test('gives every name it shows all the room that name needs', async () => {
    const [stop] = richReport().dossier.purchase?.observations ?? [];
    if (!stop) throw new Error('the fixture has a step');
    for (const stages of [STAGES.slice(0, 5), STAGES.slice(5)]) {
      await resize(360, 780);
      const shown = emptyReport();
      const observations = stages.map((stage, index) => ({ ...stop, id: `o${index + 1}`, seq: index, stage }));
      await showReport({ ...shown, dossier: { purchase: makeJourney(observations), answers: [] } });
      const names = findAll('.on-screen .across-stage');
      expect(names.length).toBeGreaterThan(0);
      expect(names.filter(({ scrollWidth, clientWidth }) => scrollWidth > clientWidth)).toEqual([]);
      expect(findProblems()).toEqual([]);
    }
  });
});

describe('selecting a knot', () => {
  test('goes to its finding and marks both', async () => {
    await showReport(richReport());
    const knot = find<HTMLAnchorElement>('.on-screen .across-mark:last-of-type');
    knot.click();
    await vi.waitUntil(() => location.hash === knot.hash);
    expect(knot.getAttribute('aria-current')).toBe('true');
    const [chosen, ...others] = findAll('.finding[data-chosen]');
    expect(others).toEqual([]);
    expect(`#${chosen?.id}`).toBe(knot.hash);
    await vi.waitUntil(() => {
      const top = chosen?.getBoundingClientRect().top ?? -1;
      return top >= 0 && top < innerHeight;
    });
  });
  test('works when a finding has an id made to break out of an attribute', async () => {
    await showReport(richReport(findingWith({ id: '"><img src=x onerror=alert(1)>' })));
    const ids = findAll('.finding').map(({ id }) => id);
    expect(ids.every((id) => /^finding-\d+$/.test(id) || id === 'finding')).toBe(true);
    expect(findAll('img')).toHaveLength(0);
  });
});

describe('pictures', () => {
  test('are cut around what was measured, with its size written on them', async () => {
    await showReport(richReport());
    const article = findAll('.finding').find((item) => item.textContent?.includes('65% smaller'));
    expect([...(article?.querySelectorAll('.picture-tag text') ?? [])].map((tag) => tag.textContent)).toEqual([
      '354 \u00d7 52',
      '200 \u00d7 32',
    ]);
    expect(article?.querySelector('.picture-sizes')?.textContent).toContain('200 by 32 px');
    expect(article?.querySelector('svg.picture-cut')?.getAttribute('aria-label')).toBeTruthy();
  });
  test('without one, a plain sentence says why', async () => {
    await showReport(richReport(), { shots: [] });
    expect(findAll('.picture')).toHaveLength(0);
    expect(textsOf('.picture-none')).toContain(say('report.pictureMissing'));
    expect(textsOf('.picture-none')).toContain(say('report.noPicture'));
  });
  test('without one, the sizes that were measured are still written', async () => {
    await showReport(richReport(), { shots: [] });
    const article = findAll('.finding').find(({ textContent }) => textContent?.includes('65% smaller'));
    expect([...(article?.querySelectorAll('.picture-sizes li') ?? [])].map((line) => line.textContent?.trim())).toEqual(
      [
        '\u201cYes, protect it\u201d is 354 by 52 px. Its letters are 17 px and their contrast is 7.5 to 1.',
        '\u201cNo, I like stains\u201d is 200 by 32 px. Its letters are 12 px and their contrast is 2.6 to 1.',
      ],
    );
  });
  test('of a visit of its own say that none was kept', async () => {
    await showReport(richReport(findingWith({ at: 't1', records: ['t1'] })));
    expect(new Set(textsOf('.picture-none'))).toEqual(new Set([say('report.picture.apart')]));
  });
  test('say that a contrast was not measured, and never write it as a number', async () => {
    const { dossier, ...rest } = richReport();
    const { purchase } = dossier;
    if (!purchase) throw new Error('the fixture has a purchase');
    const observations = purchase.observations.map((seen) => ({
      ...seen,
      controls: seen.controls.map((control) => ({ ...control, contrast: null })),
    }));
    await showReport({ ...rest, dossier: { ...dossier, purchase: { ...purchase, observations } } });
    const sizes = textsOf('.picture-sizes li');
    expect(sizes.length).toBeGreaterThan(0);
    for (const text of sizes) expect(text).toContain('contrast was not measured');
    expect(document.body.textContent).not.toMatch(/null|NaN/);
  });
  test('take nothing but picture data from the file', async () => {
    const shots: Shot[] = [{ id: 's2', webp: '" onload="alert(1)' }];
    await showReport(richReport(), { shots });
    expect(find('image').getAttribute('onload')).toBeNull();
    expect(find('image').getAttribute('href')).toMatch(/^data:image\/webp;base64,/);
  });
});

describe('the bill as a table', () => {
  test('has every row with its role, the total and what is left over', async () => {
    await showReport(richReport());
    press(say('thread.asTable') + say('ledger.title'));
    await drawn();
    const last = findAll('.ledger-step').at(-1);
    expect(last?.textContent).toContain('Fabric care cover');
    expect(last?.querySelector('.ledger-left')?.textContent).toContain('\u20b93');
    expect(findAll('.ledger-step')).toHaveLength(4);
  });
  test('shows both readings of a bill that can be read two ways', async () => {
    const shown = richReport();
    const { ledger } = shown.assessment;
    const steps =
      ledger?.steps.map((step) => ({ ...step, readings: step.readings.flatMap((one) => [one, one]) })) ?? [];
    const assessment: Assessment = { ...shown.assessment, ledger: ledger && { ...ledger, steps } };
    await showReport({ ...shown, assessment });
    expect(textsOf('.ledger caption')).toContain(say('ledger.reading.one'));
    expect(textsOf('.ledger caption')).toContain(say('ledger.reading.two'));
  });
  test('says so when nothing could be read', async () => {
    const shown = richReport();
    const ledger = shown.assessment.ledger && { ...shown.assessment.ledger, steps: [], first: null, last: null };
    await showReport({ ...shown, assessment: { ...shown.assessment, ledger } });
    expect(textOf('.ledgers')).toContain(say('ledger.none'));
    expect(findAll('.report-price')).toHaveLength(0);
  });
});

describe('answers', () => {
  test('a question takes an answer and passes it on', async () => {
    const onAnswer = vi.fn();
    await showReport(richReport(), { onAnswer });
    await openAll();
    const form = find<HTMLFormElement>('.ask form');
    const field = form.querySelector('textarea');
    if (!field) throw new Error('the question has no field');
    field.value = '   ';
    form.dispatchEvent(new SubmitEvent('submit', { cancelable: true, bubbles: true }));
    expect(onAnswer).not.toHaveBeenCalled();
    field.value = ' Yes, in our stock sheet. ';
    form.requestSubmit();
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith('false-urgency', 'Yes, in our stock sheet.');
  });
  test('an answered question says that it was answered and not tested', async () => {
    await showReport(richReport(), { onAnswer: vi.fn() });
    expect(textOf('.answered')).toBe(
      'Answered by you, not tested Yes. We reviewed every tag in our tag manager. 23 December 2026'.replace(
        / (?=Yes|23)/g,
        '',
      ),
    );
  });
  test('a sealed file cannot take one', async () => {
    await showReport(richReport());
    expect(findAll('textarea')).toHaveLength(0);
    expect(textOf('.question-words')).toBe(say('question.false-urgency'));
  });
});

describe('checking the file', () => {
  const check = async (answer: () => Promise<VerifyResult>) => {
    await showReport(richReport(), { onCheck: answer });
    press(say('report.check'));
    await vi.waitUntil(() => textOf('.seal-status') !== '' && textOf('.seal-status') !== say('report.checking'));
    await drawn();
    expect(await accessProblems()).toEqual([]);
    return textOf('.seal-status');
  };
  test('says unchanged', async () => {
    expect(await check(async () => ({ ok: true, seal: '', problems: [] }))).toBe(say('report.checked.ok'));
  });
  test('says how many places differ and which records', async () => {
    const problems = [
      { kind: 'payload-changed', at: 'record 3' },
      { kind: 'seal-differs', at: 'seal' },
    ] as const;
    const words = await check(async () => ({ ok: false, seal: '', problems: [...problems] }));
    expect(words).toContain(say('report.checked.bad', { count: 2 }));
    expect(words).toContain('record 3');
  });
  test('uses the singular for one difference', async () => {
    const problems = [{ kind: 'not-canonical', at: 'file' }] as const;
    const words = await check(async () => ({ ok: false, seal: null, problems: [...problems] }));
    expect(words).toContain(say('report.checked.bad.one'));
  });
  test('never passes when the browser cannot check', async () => {
    expect(await check(() => Promise.reject(new Error('no hash')))).toBe(say('report.checked.cannot'));
  });
  test('says that it is working on it', async () => {
    await showReport(richReport(), { onCheck: () => new Promise(() => {}) });
    press(say('report.check'));
    await drawn();
    expect(textOf('.seal-status')).toBe(say('report.checking'));
  });
});

describe('in the extension', () => {
  test('tying the book is the main action and is confirmed', async () => {
    const onTie = vi.fn();
    const onSaveSteps = vi.fn();
    await showReport(richReport(), { onTie, onSaveSteps, onCheck: vi.fn() });
    expect(textsOf('.primary')).toEqual([say('book.tie')]);
    press(say('book.tie'));
    press(say('report.steps'));
    await drawn();
    expect(onTie).toHaveBeenCalledOnce();
    expect(onSaveSteps).toHaveBeenCalledOnce();
    expect(textOf('.seal-status')).toContain(say('book.tied'));
  });
  test('print opens the browser dialog', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    await showReport(richReport());
    press(say('report.print'));
    expect(print).toHaveBeenCalledOnce();
    print.mockRestore();
  });
});

describe('two packs compared', () => {
  const compare = async (changes: readonly Change[]) => {
    const shown = richReport();
    await showReport(shown, { compareWith: { pack: shown.pack, changes } });
  };
  test('puts what is new, changed and resolved in three groups, each with its mark', async () => {
    await compare(CHANGES);
    expect(findAll('.changes-sort').map(({ dataset }) => dataset.sort)).toEqual(['new', 'changed', 'resolved']);
    expect(findAll('.changes-sort .line svg')).toHaveLength(4);
    expect(textOf('[data-sort="new"]')).toContain('\u20b929');
    expect(textOf('[data-sort="changed"]')).toContain('\u20b949');
    expect(textOf('.changes')).not.toMatch(/\{|\}|undefined/);
    expect(findProblems()).toEqual([]);
    expect(await accessProblems()).toEqual([]);
  });
  test('says so when nothing is different', async () => {
    await compare([]);
    expect(textOf('.changes')).toContain(say('report.compare.none'));
  });
});

describe('an empty pack', () => {
  test.each(SIZES)('is a report with 13 loose ends and no thread at %i by %i', async (width, height) => {
    await resize(width, height);
    await showReport(emptyReport(), { onCheck: vi.fn() });
    expect(textOf('h1')).toBe(say('report.title.empty'));
    expect(findAll('.across-wrap')).toHaveLength(0);
    expect(findAll('.line')).toHaveLength(13);
    expect(findProblems()).toEqual([]);
    expect(await accessProblems()).toEqual([]);
  });
});

describe('hostile text', () => {
  const hostile = (words: string) => {
    const shown = richReport(
      findingWith({
        words: { label: words, accept: words, decline: words, shown: words, step: words },
        origin: {
          from: 'script',
          block: words,
          chain: [{ url: `https://cdn.example.com/${words}`, name: words, library: false }],
        },
        records: ['o2.r2', 'o2.c1', words],
      }),
    );
    const purchase = shown.dossier.purchase;
    if (!purchase) throw new Error('the fixture has a purchase');
    const observations = purchase.observations.map((seen) => ({
      ...seen,
      rows: seen.rows.map((row) => ({ ...row, label: words })),
      controls: seen.controls.map((control) => ({ ...control, text: words })),
    }));
    const answers = [{ pattern: 'rogue-malware' as const, text: words, at: words }];
    const sections = shown.assessment.sections.map((section) =>
      section.answer ? { ...section, answer: answers[0] ?? section.answer } : section,
    );
    return {
      ...shown,
      dossier: { ...shown.dossier, purchase: { ...purchase, site: words, observations }, answers },
      assessment: { ...shown.assessment, sections },
    };
  };
  const TEXTS = [
    ['markup', HOSTILE],
    ['a word of 600 characters', LONG_WORD + LONG_WORD],
    ['text that runs the other way', '\u202e\u0634\u062d\u0646 '.repeat(20)],
  ] as const;
  const CASES = TEXTS.flatMap(([name, words]) => SIZES.map(([width, height]) => ({ name, words, width, height })));
  test.each(CASES)('$name is shown as the text it is and moves nothing at $width', async ({ words, width, height }) => {
    const title = document.title;
    await resize(width, height);
    await showReport(hostile(words), { onAnswer: vi.fn() });
    await openAll();
    expect(find('.finding').textContent).toContain(inLine(words));
    expect(find('.finding').textContent).not.toContain('\u202e');
    expect(findAll('img, script')).toHaveLength(0);
    expect(findProblems()).toEqual([]);
    expect(document.title).toBe(title);
    expect(await accessProblems()).toEqual([]);
  });
});

describe('characters that turn the reading direction', () => {
  const TURNED = 'Gift wrap\u202e';
  /** Where each digit of an amount is drawn, in the order it is written. */
  const digitsIn = (selector: string, amount: string) => {
    const words = document.createTreeWalker(find(selector), NodeFilter.SHOW_TEXT).nextNode();
    const start = words?.textContent?.indexOf(amount) ?? -1;
    if (!words || start < 0) throw new Error(`${amount} is not in ${selector}`);
    return [...amount].map((_, index) => {
      const range = document.createRange();
      range.setStart(words, start + index);
      range.setEnd(words, start + index + 1);
      return range.getBoundingClientRect().left;
    });
  };
  const isInOrder = (places: readonly number[]) => places.every((left, index) => left >= (places[index - 1] ?? 0));

  test('in a product name do not turn the amount after it', async () => {
    const [, sneaked] = FINDINGS;
    if (!sneaked) throw new Error('the fixture has a sneaked item');
    await showReport(richReport([{ ...sneaked, words: { label: TURNED } }]));
    expect(textOf('.finding-says')).toBe('Gift wrap, \u20b999. You did not add it.');
    expect(isInOrder(digitsIn('.finding-says', '\u20b999. You'))).toBe(true);
  });
  test('do not turn the amounts of a comparison', async () => {
    const shown = richReport();
    const changes = CHANGES.map((change) => ({ ...change, label: TURNED }));
    await showReport(shown, { compareWith: { pack: shown.pack, changes } });
    expect(isInOrder(digitsIn('.change-says', '\u20b929'))).toBe(true);
    expect(textsOf('.change-says').join('')).not.toContain('\u202e');
  });
});

describe('the price', () => {
  const withPrices = (first: number, last: number) => {
    const shown = richReport([]);
    const { ledger } = shown.assessment;
    if (!ledger) throw new Error('the fixture has a ledger');
    const prices = { first: first as Paise, last: last as Paise };
    return { ...shown, assessment: { ...shown.assessment, ledger: { ...ledger, ...prices } } };
  };
  test('that never moved is said to be straight', async () => {
    const shown = withPrices(129_900, 129_900);
    const { ledger } = shown.assessment;
    // A price that stayed the same has no late rows in its bill either.
    const components = ledger.components.filter(({ advertised }) => advertised);
    await showReport({ ...shown, assessment: { ...shown.assessment, ledger: { ...ledger, components } } });
    expect(textOf('.report-added')).toBe(say('thread.nothing'));
  });
  test('that is very long still fits its column', async () => {
    await resize(360, 780);
    await showReport(withPrices(1, 99_999_999_999));
    expect(findProblems()).toEqual([]);
  });
});
