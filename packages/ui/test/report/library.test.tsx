import { say } from '@straight-audit/core/copy';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Library, type ShelvedJourney } from '../../src/report/index.ts';
import { HOSTILE, LONG_WORD } from '../fixtures/journey.ts';
import { SHELF } from '../fixtures/panel.ts';
import { findProblems } from '../layout/inspect.ts';
import { accessProblems, clear, drawn, find, findAll, LAPTOP, press, resize, SIZES, show, textOf } from '../stage.ts';

const calls = { onOpen: vi.fn(), onDelete: vi.fn(), onDeleteAll: vi.fn() };
const showShelf = async (journeys: readonly ShelvedJourney[] = SHELF) => {
  show(<Library journeys={journeys} bytesUsed={4_600_000} {...calls} />);
  await drawn();
};
const isFine = async () => {
  expect(findProblems()).toEqual([]);
  expect(await accessProblems()).toEqual([]);
};

afterEach(async () => {
  clear();
  vi.clearAllMocks();
  await resize(...LAPTOP);
});

test.each(SIZES)('with journeys, each is a closed book with its own thread at %i by %i', async (width, height) => {
  await resize(width, height);
  await showShelf();
  const threads = findAll('.book-thread').map((thread) => thread.innerHTML);
  expect(new Set(threads).size).toBe(SHELF.length);
  expect(textOf('.book-words')).toContain('shop.example.in');
  expect(textOf('.shelf-head')).toContain('4.6 MB used.');
  await isFine();
});
test('the whole cover opens the journey', async () => {
  await showShelf();
  findAll('.book')[1]?.click();
  expect(calls.onOpen).toHaveBeenCalledExactlyOnceWith('j-2');
});
test.each(SIZES)('empty, it has a pair of stitch holes and a sentence at %i by %i', async (width, height) => {
  await resize(width, height);
  await showShelf([]);
  expect(textOf('.shelf-empty')).toBe(say('library.empty'));
  expect(findAll('.shelf-holes')).toHaveLength(1);
  expect(findAll('button')).toHaveLength(0);
  await isFine();
});

describe('deleting', () => {
  const askForSecond = async () => {
    await showShelf();
    press(say('library.delete.named', { site: 'shop.example.in', day: '21 December 2026' }));
    await drawn();
  };
  test.each(SIZES)(
    'asks first, with two answers of equal weight, and takes the keyboard there at %i by %i',
    async (width, height) => {
      await resize(width, height);
      await askForSecond();
      expect(calls.onDelete).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(find('.shelf-ask'));
      expect(textOf('.shelf-ask p')).toBe(say('library.deleteAsk'));
      const widths = findAll('.even button').map(({ offsetWidth, offsetHeight }) => `${offsetWidth} ${offsetHeight}`);
      expect(new Set(widths).size).toBe(1);
      await isFine();
      press(say('library.keep'));
      await drawn();
    },
  );
  test('happens only after a yes', async () => {
    await askForSecond();
    press(say('library.keep'));
    await drawn();
    expect(findAll('.shelf-ask')).toHaveLength(0);
    expect(calls.onDelete).not.toHaveBeenCalled();
    await askForSecond();
    press(say('library.delete'));
    await drawn();
    expect(calls.onDelete).toHaveBeenCalledExactlyOnceWith('j-2');
    expect(findAll('.shelf-ask')).toHaveLength(0);
  });
  test('all of them asks too, and says how many', async () => {
    await showShelf();
    press(say('library.deleteAll'));
    await drawn();
    expect(textOf('.shelf-ask p')).toBe(say('library.deleteAll.ask', { count: 4 }));
    await isFine();
    press(say('library.deleteAll'));
    expect(calls.onDeleteAll).toHaveBeenCalledOnce();
  });
});

test.each([HOSTILE, LONG_WORD + LONG_WORD])('a site named %.12s is text and stays on its book', async (site) => {
  await resize(360, 780);
  await showShelf(SHELF.map((journey) => ({ ...journey, site })));
  expect(find('.book-site').textContent).toBe(site);
  expect(findAll('img')).toHaveLength(0);
  await isFine();
});
