import type { Control, Dialog, Observation } from '@straight-audit/core';
import { observation } from '@straight-audit/core';
import { makeObservation, PAGE, rupees } from '@straight-audit/core/fixtures';
import { describe, expect, test } from 'vitest';
import type { FrameRoom } from '../src/page/api.ts';
import { mergeFrames } from '../src/replay/merge.ts';

const control = (id: string, group = 'form'): Control => ({
  ...{ id, text: id, kind: 'other', group, rect: { x: 10, y: 20, w: 30, h: 40 }, fontPx: 14, contrast: 7 },
  ...{ inView: true, origin: PAGE },
});
const dialog = (id: string, controls: string[]): Dialog => ({
  ...{ id, key: 'k', text: 'Join', asks: 'signup', controls, blocking: false, origin: PAGE },
  rect: { x: 0, y: 0, w: 300, h: 200 },
});
const room: FrameRoom = {
  ...{ place: [0], isShown: true, isOpen: false, over: null },
  rect: { x: 500, y: 100, w: 400, h: 600 },
  port: { x: 500, y: 100 },
};
const note = { origin: 'https://pay.example.in', rect: { x: 499, y: 99, w: 402, h: 602 }, covers: 73, readable: false };

const outer: Observation = makeObservation(3, 'cart', {
  rows: [{ label: 'Total', amount: rupees(1299) }],
  controls: [control('o4.c1'), control('o4.c2', 'o4.d1')],
  dialogs: [dialog('o4.d1', ['o4.c2'])],
  frames: [note],
});
const inner: Observation = makeObservation(3, 'payment', {
  rows: [{ label: 'Fee', amount: rupees(29) }],
  controls: [control('o4.c1', 'o4.d1'), control('o4.c2')],
  dialogs: [dialog('o4.d1', ['o4.c1'])],
  title: 'Fast checkout',
});

describe('a frame beside the page', () => {
  const { observation: merged, renamed } = mergeFrames(outer, [{ room, seen: inner }]);

  test('adds its parts after the ones of the page, under new ids', () => {
    expect(merged.rows.map(({ id, label }) => [id, label])).toEqual([
      ['o4.r1', 'Total'],
      ['o4.r2', 'Fee'],
    ]);
    expect(merged.controls.map(({ id }) => id)).toEqual(['o4.c1', 'o4.c2', 'o4.c3', 'o4.c4']);
    expect(renamed[0]?.get('o4.c1')).toBe('o4.c3');
  });
  test('keeps each dialog with its own buttons', () => {
    expect(merged.dialogs.map(({ id, controls }) => [id, controls])).toEqual([
      ['o4.d1', ['o4.c2']],
      ['o4.d2', ['o4.c3']],
    ]);
    expect(merged.controls.find(({ id }) => id === 'o4.c3')?.group).toBe('o4.d2');
  });
  test('never shares a bill or a form with the page', () => {
    expect(new Set(merged.rows.map(({ group }) => group)).size).toBe(2);
    expect(merged.controls.at(-1)?.group).not.toBe('form');
  });
  test('puts each part where it is seen in the window', () => {
    expect(merged.controls.at(-1)?.rect).toEqual({ x: 510, y: 120, w: 30, h: 40 });
  });
  test('is marked as read, and the page keeps its name and step', () => {
    expect(merged.frames).toEqual([{ ...note, readable: true }]);
    expect([merged.title, merged.stage]).toEqual(['Kapas Lane', 'cart']);
    expect(() => observation.parse(merged)).not.toThrow();
  });
});

describe('a frame laid over the page', () => {
  const over = { ...room, over: ['o4.c1'] };
  const { observation: merged } = mergeFrames(
    { ...outer, offer: { title: 'Kurta', price: rupees(1299), inStock: true } },
    [{ room: over, seen: inner }],
  );

  test('is where the shopper is, so nothing behind it is kept', () => {
    expect([merged.title, merged.stage, merged.offer]).toEqual(['Fast checkout', 'payment', undefined]);
    expect(merged.rows.map(({ label }) => label)).toEqual(['Fee']);
    expect(merged.controls.map(({ id }) => id)).toEqual(['o4.c1', 'o4.c2', 'o4.c3']);
  });
  test('leaves the address of the page as it is', () => expect(merged.path).toBe('/cart'));
});

test('a frame that did not look for something leaves that open for the whole step', () => {
  const { observation: merged } = mergeFrames(outer, [{ room, seen: { ...inner, ran: ['rows', 'frames'] } }]);
  expect(merged.ran).toEqual(['rows', 'frames']);
});

test('a frame that was not read stays marked as unread', () => {
  const other = { ...note, rect: { x: 0, y: 700, w: 200, h: 60 } };
  const { observation: merged } = mergeFrames({ ...outer, frames: [note, other] }, [{ room, seen: inner }]);
  expect(merged.frames.map(({ readable }) => readable)).toEqual([true, false]);
});
