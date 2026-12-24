import { en } from '@straight-audit/core/copy';
import { expect, test } from 'vitest';
import { missingWords, wordsForScripts } from '../plugin/words.ts';

test('a page keeps the words its scripts ask for, and leaves out those of the command line', () => {
  const words = wordsForScripts();
  expect(words['thread.nothing']).toBe(en['thread.nothing']);
  expect(words['site.demo.auto']).toBe(en['site.demo.auto']);
  expect(Object.keys(words).filter((key) => /^(?:cli|panel|report)\./.test(key))).toEqual([]);
});

test('a script that asks for a word that was left out is noticed', () => {
  const words = wordsForScripts();
  expect(missingWords('say("thread.nothing")', words)).toEqual([]);
  expect(missingWords('say("report.compare.title"),say(`site.home.title`)', words).sort()).toEqual([
    'report.compare.title',
    'site.home.title',
  ]);
});
