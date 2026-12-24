// The layout check is only worth something if it sees a fault that is really there.
import { afterEach, expect, test } from 'vitest';
import { host } from '../stage.ts';
import { findProblems } from './inspect.ts';

const problemsIn = (markup: string) => {
  host.innerHTML = markup;
  return findProblems();
};
afterEach(() => {
  host.innerHTML = '';
});

test('ordinary text has no problems', () => {
  expect(problemsIn('<p>One line.</p><p>\u20b91,299</p>')).toEqual([]);
});
test('text on text is seen', () => {
  const lying = '<p style="margin: 0">One line of text</p><p style="margin: -14px 0 0">Another line of text</p>';
  expect(problemsIn(lying)[0]).toMatch(/^text on text/);
});
test('an amount that is cut off is seen, across and down', () => {
  expect(problemsIn('<p style="width: 40px; overflow: hidden; white-space: nowrap">\u20b912,34,567</p>')[0]).toMatch(
    /^amount cut off/,
  );
  expect(problemsIn('<p style="height: 6px; overflow: hidden">\u20b912,34,567</p>')[0]).toMatch(/^amount cut off/);
});
test('an amount that can be scrolled to is not cut off', () => {
  expect(problemsIn('<div style="height: 20px; overflow-y: auto"><p>Text</p><p>\u20b912</p></div>')).toEqual([]);
});
test('a page that scrolls sideways is seen', () => {
  const problems = problemsIn('<p style="width: 3000px; text-align: right">Far away</p>').join(' ');
  expect(problems).toContain('the page is 3000 px wide');
  expect(problems).toContain('text past the edge');
});
test('text too small to read is seen, in a scaled drawing too', () => {
  expect(problemsIn('<p style="font-size: 14px">Small</p>')[0]).toBe('text of 14.0 px: Small');
  const drawing = '<svg viewBox="0 0 200 40" width="100" height="20"><text y="20" font-size="20">Half</text></svg>';
  expect(problemsIn(drawing)[0]).toBe('text of 10.0 px: Half');
});
test('text for a screen reader only is left alone', () => {
  expect(problemsIn('<p><span class="unseen" style="font-size: 1px">Hidden</span></p>')).toEqual([]);
});
