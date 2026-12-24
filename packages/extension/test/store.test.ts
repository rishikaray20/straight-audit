import type { Observation, PackData } from '@straight-audit/core';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { makeObservation } from '../../core/test/fixtures/index.ts';
import { type Book, MOST_BOOKS } from '../src/store/book.ts';
import { isFull } from '../src/store/database.ts';
import { sha256 } from '../src/store/sha256.ts';
import { openBook } from '../src/store/shelf.ts';
import { createFakeBrowser, type FakeBrowser } from './fake-host.ts';

let browser: FakeBrowser;
beforeEach(() => {
  browser = createFakeBrowser();
});
afterEach(() => vi.unstubAllGlobals());

const PACK = { schema: 1, journeys: [], shots: [] } as unknown as PackData;
const bookAt = (day: number): Book => ({
  cover: {
    id: `j-${day}`,
    site: 'https://shop.example.in',
    at: `2026-12-${String(day).padStart(2, '0')}`,
    found: 1,
    loose: 2,
    bytes: 10,
  },
  pack: PACK,
});

describe('the shelf', () => {
  test('keeps the newest ten and shows them newest first', async () => {
    const { shelf } = browser.host;
    for (let day = 1; day <= MOST_BOOKS + 2; day += 1) await shelf.bind(bookAt(day), null);
    const covers = await shelf.covers();
    expect(covers.map(({ id }) => id)).toEqual([12, 11, 10, 9, 8, 7, 6, 5, 4, 3].map((day) => `j-${day}`));
    expect(browser.database.tables.get('packs')?.size).toBe(MOST_BOOKS);
  });

  test('keeps nothing of a change that failed halfway', async () => {
    const { shelf } = browser.host;
    await shelf.keepStep('j-a', 0, makeObservation(0, 'cart'));
    const broken = { ...bookAt(1), cover: { ...bookAt(1).cover, id: 'Not an id' } };
    await expect(shelf.bind(broken, 'j-a')).rejects.toThrow();
    expect(await shelf.covers()).toEqual([]);
    expect(await shelf.steps('j-a')).toHaveLength(1);
  });

  test('does not hand out what does not fit the contract', async () => {
    const { shelf } = browser.host;
    await shelf.keepStep('j-a', 0, { ...makeObservation(0, 'cart'), note: 'added' } as Observation);
    await expect(shelf.steps('j-a')).rejects.toThrow();
  });

  test('has no pack for a book that is gone', async () => {
    expect(await openBook(browser.host.shelf, 'j-gone')).toBeNull();
  });

  test('says so when there is no room', async () => {
    browser.database.fill();
    const error = await browser.host.shelf.bind(bookAt(1), null).catch((reason: unknown) => reason);
    expect(isFull(error)).toBe(true);
    expect(isFull(new Error('Session storage quota bytes exceeded.'))).toBe(true);
    expect(isFull(new Error('Something else.'))).toBe(false);
    expect(isFull('quota')).toBe(false);
  });
});

test('what is read from the session is checked like anything else', async () => {
  browser.area.values.set('recording', { id: 'j-a' });
  await expect(browser.session.read('recording')).rejects.toThrow();
});

test('the hash is the one everybody else computes', async () => {
  expect(await sha256('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  expect(await sha256('\u20b91,328')).toMatch(/^[\da-f]{64}$/);
});
