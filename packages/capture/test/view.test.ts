import { observation } from '@straight-audit/core';
import { expect, test } from 'vitest';
import { renumber, sameView } from '../src/index.ts';
import { openPage, read } from './open-page.ts';

const PAGE =
  '<div><p>Delivery ₹49</p><p>Total ₹49</p></div><p>Sale ends in <b id=clock>02:14:59</b></p><p>Only 2 left in stock</p><label><input type=checkbox> Gift wrap ₹99</label><label>Name <input></label><div role=dialog style="position:fixed;inset:30%;background:#fff"><h3>Get our app</h3><p id=in>Offer ends in 0:59</p><button>Install</button><button>No thanks</button></div>';

const click = (id: string) => ({
  ...{ id, at: '2026-12-23T10:00:00.000Z', did: 'click' as const },
  target: { role: 'button', name: 'Go', text: 'Go', css: 'button' },
});

test('an observation can take another place, with every id inside it', () => {
  const first = openPage(PAGE, { path: '/cart' }).look({ actions: [click('o1.a1')] });
  const moved = observation.parse(renumber(first, 6));
  expect(moved).toMatchObject({ id: 'o7', seq: 6 });
  expect(JSON.stringify(moved)).not.toMatch(/"o1[."]/);
  expect(moved.dialogs[0]?.controls).toEqual(
    moved.controls.filter(({ group }) => group === 'o7.d1').map(({ id }) => id),
  );
  expect(moved.actions[0]?.id).toBe('o7.a1');
  expect(renumber(moved, 0)).toEqual(first);
});

test('a group that only looks like an id is left alone', () => {
  const first = read('<button>Go on</button>');
  const odd = { ...first, controls: first.controls.map((control) => ({ ...control, group: 'o1.d1' })) };
  expect(renumber(odd, 3).controls[0]?.group).toBe('o1.d1');
});

test('a clock that ticks and a page that scrolls are the same view', () => {
  const page = openPage(`${PAGE}<div style="height:3000px"></div>`, { path: '/cart' });
  const first = page.look();
  (page.doc.getElementById('clock') as HTMLElement).textContent = '02:14:58';
  (page.doc.getElementById('in') as HTMLElement).textContent = 'Offer ends in 0:58';
  page.win.scrollTo(0, 200);
  const later = page.look({ seq: 4 });
  expect(later.timers[0]?.remainingMs).not.toBe(first.timers[0]?.remainingMs);
  expect(sameView(first, later)).toBe(true);
});

test.each([
  ['a price', (doc: Document) => doc.querySelector('p')?.replaceChildren('Delivery ₹59')],
  ['a tick', (doc: Document) => doc.querySelector<HTMLInputElement>('input')?.click()],
  [
    'a new line',
    (doc: Document) => doc.querySelector('div')?.prepend(doc.createElement('p').textContent ?? '', 'Fee ₹9'),
  ],
  ['a dialog that is gone', (doc: Document) => doc.querySelector('[role=dialog]')?.remove()],
  ['a clock that is gone', (doc: Document) => doc.getElementById('clock')?.parentElement?.remove()],
  ['a claim', (doc: Document) => doc.body.append('23 people are viewing this')],
])('%s makes it another view', (_, change) => {
  const page = openPage(PAGE, { path: '/cart' });
  const first = page.look();
  change(page.doc);
  expect(sameView(first, page.look())).toBe(false);
});
