import { expect, test } from 'vitest';
import { describeTarget, pathTo } from '../src/watch/target.ts';
import { openPage } from './open-page.ts';

const NOBODY = new Set<string>();
const keep = (text: string) => text;

test.each([
  ['<button>Go</button>', 'button', 'button', 'Go'],
  ['<a href=/x>Next step</a>', 'a', 'link', 'Next step'],
  ['<input type=submit value="Pay now">', 'input', 'button', 'Pay now'],
  ['<label>Phone <input type=tel></label>', 'input', 'textbox', 'Phone'],
  ['<label>How many <input type=number></label>', 'input', 'spinbutton', 'How many'],
  ['<input type=search aria-label="Search">', 'input', 'searchbox', 'Search'],
  ['<label for=t>Notes</label><textarea id=t></textarea>', 'textarea', 'textbox', 'Notes'],
  ['<div role=tab>Cards</div>', '[role=tab]', 'tab', 'Cards'],
  ['<span id=a>Remove</span><button aria-labelledby=a>x</button>', 'button', 'button', 'Remove'],
  ['<button title="Close"></button>', 'button', 'button', 'Close'],
  ['<button><svg aria-label="Menu"></svg></button>', 'button', 'button', 'Menu'],
  ['<p>Plain</p>', 'p', '', 'Plain'],
])('%s', (html, selector, role, name) => {
  const { doc } = openPage(html);
  expect(describeTarget(doc, doc.querySelector(selector) as Element, NOBODY)).toMatchObject({ role, name });
});

test('a path is short, leads to one element, and leaves out names a framework made up', () => {
  const { doc } = openPage(
    '<div id=":r7:"><ul id=list><li><button>A</button></li><li><button>B</button><button>C</button></li></ul><input type=radio name=pay value=upi><input type=radio name=pay value=cod><input name=gift><div id=item-123456><i></i></div><p><i></i></p></div>',
  );
  const paths = [...doc.querySelectorAll('button, input, i')].map((element) => {
    const path = pathTo(element, keep);
    expect(doc.querySelectorAll(path)).toHaveLength(1);
    expect(doc.querySelector(path)).toBe(element);
    return path;
  });
  expect(paths).toEqual([
    'li:nth-of-type(1) > button',
    'li:nth-of-type(2) > button:nth-of-type(1)',
    'button:nth-of-type(2)',
    'input[name=pay][value=upi]',
    'input[name=pay][value=cod]',
    'input[name=gift]',
    'div > i',
    'p > i',
  ]);
});

test('a path into an open shadow root starts at its host, and one that is too long is left out', () => {
  const { doc } = openPage('<div id=host></div>');
  const root = (doc.getElementById('host') as HTMLElement).attachShadow({ mode: 'open' });
  root.innerHTML = '<p></p><p><b></b></p>';
  expect(pathTo(root.querySelector('b') as Element, keep)).toBe('#host b');
  let deep: Element = doc.body;
  for (let level = 0; level < 200; level += 1) {
    deep.append(doc.createElement('div'), doc.createElement('div'));
    deep = deep.lastElementChild as Element;
  }
  expect(pathTo(deep, keep).length).toBeLessThanOrEqual(400);
  expect(pathTo(doc.createElement('i'), keep)).toBe('');
});

test('a private value in an id or a name stays out of the path', () => {
  const { doc } = openPage('<div id=address-meenakshi><button>Deliver to Meenakshi</button></div>');
  const target = describeTarget(doc, doc.querySelector('button') as Element, new Set(['Meenakshi']));
  expect(JSON.stringify(target)).not.toMatch(/meenakshi/i);
  expect(target.css).toBe('button');
});
