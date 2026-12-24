// A picture must have the fields of a frame covered where they are on the screen, and must not forget a
// field that a closed part of the page draws.
import type { Rect } from '@straight-audit/core';
import { expect, test } from 'vitest';
import { privateAreas, type ShadowOf } from '../src/index.ts';
import { framesReady, type OpenPage, openPage } from './open-page.ts';

const NOBODY = new Set<string>();
const isCovered = (areas: readonly Rect[], { x, y, w, h }: Rect) =>
  areas.some((area) => area.x <= x && area.y <= y && area.x + area.w >= x + w && area.y + area.h >= y + h);
const boxIn = ({ doc }: OpenPage, id: string): Rect => {
  const { left: x, top: y, width: w, height: h } = (doc.getElementById(id) as Element).getBoundingClientRect();
  return { x, y, w, h };
};

const FIELD = '<body style=margin:0><input style=position:absolute;left:200px;top:60px;width:100px;height:20px>';
const frame = (style: string, inside = FIELD) =>
  `<iframe id=frame width=400 height=200 style="${style}" srcdoc="${inside.replaceAll('"', '&quot;')}"></iframe>`;

test.each([
  ['a border', 'border:10px solid', 10],
  ['padding', 'border:0;padding:30px', 30],
  ['a border and padding', 'border:5px solid;padding:20px', 25],
])('a field in a frame with %s is covered where it is', async (_, style, edge) => {
  const page = openPage(frame(style));
  await framesReady(page);
  const { x, y } = boxIn(page, 'frame');
  const areas = privateAreas(page.doc, NOBODY);
  expect(isCovered(areas, { x: x + edge + 200, y: y + edge + 60, w: 100, h: 20 })).toBe(true);
  // Only the field, not the frame around it.
  expect(isCovered(areas, boxIn(page, 'frame'))).toBe(false);
});

test.each([
  ['smaller', frame('border:0;transform:scale(.7);transform-origin:0 0')],
  ['smaller by its own word for it', frame('border:0;scale:.7')],
  ['mirrored', frame('border:0;transform:scaleX(-1)')],
  ['upside down', frame('border:0;rotate:180deg')],
  ['in a box that is smaller', `<div style="transform:scale(.5);transform-origin:0 0">${frame('border:0')}</div>`],
])('a frame that is shown %s is covered whole', async (_, html) => {
  const page = openPage(html);
  await framesReady(page);
  expect(isCovered(privateAreas(page.doc, NOBODY), boxIn(page, 'frame'))).toBe(true);
});

test('a frame that was only moved is not covered whole', async () => {
  const page = openPage(frame('border:0;transform:translate(40px,30px)'));
  await framesReady(page);
  const { x, y } = boxIn(page, 'frame');
  const areas = privateAreas(page.doc, NOBODY);
  expect(isCovered(areas, { x: x + 200, y: y + 60, w: 100, h: 20 })).toBe(true);
  expect(isCovered(areas, boxIn(page, 'frame'))).toBe(false);
});

const closedIn = (html: string, inside: string) => {
  const page = openPage(html);
  const host = page.doc.getElementById('host') as HTMLElement;
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = inside;
  const shadowOf: ShadowOf = (element) => (element === host ? root : element.shadowRoot);
  return { page, root, shadowOf };
};
const CLOSED_FIELD = '<input id=code value="583920" style="width:300px;height:40px">';

test.each([
  ['nothing', ''],
  ['a space', ' '],
  ['a line break and a note', '\n<!-- drawn by a script -->\n'],
])('a custom part of the page that holds only %s is covered, because nobody can say what it draws', (_, inside) => {
  const { page } = closedIn(`<otp-box id=host style="display:block">${inside}</otp-box>`, CLOSED_FIELD);
  expect(isCovered(privateAreas(page.doc, NOBODY), boxIn(page, 'host'))).toBe(true);
  expect(page.look().frames).toMatchObject([{ readable: false }]);
});

test('when the browser lets us in, a closed part is read and covered like any other', () => {
  const { page, root, shadowOf } = closedIn(
    '<div id=host></div><p>Sent to Meenakshi</p><p>Total ₹1,299</p>',
    `<label>Full name <input value="Meenakshi" style="width:300px;height:40px"></label><p id=fee>Platform fee ₹29</p>`,
  );
  const { left: x, top: y, width: w, height: h } = (root.querySelector('input') as Element).getBoundingClientRect();
  const areas = privateAreas(page.doc, NOBODY, shadowOf);
  expect(isCovered(areas, { x, y, w, h })).toBe(true);
  const seen = page.look({ shadowOf });
  expect(JSON.stringify(seen)).not.toContain('Meenakshi');
  expect(seen.rows.map(({ label }) => label)).toContain('Platform fee');
  expect(seen.frames).toEqual([]);
});
