import { expect, test } from 'vitest';
import { originFrom, type StackTrace } from '../src/replay/stacks.ts';

const PAGE = 'https://shop.example.in/cart?token=1';
const call = (file: string) => ({ url: file && `https://shop.example.in/${file}`, lineNumber: 3, columnNumber: 7 });
const names = (trace: StackTrace) => {
  const origin = originFrom(trace, PAGE);
  return origin?.from === 'script' ? origin.chain.map(({ name }) => name) : origin;
};

test('the call comes first and whoever put it off comes after it', () => {
  expect(names({ callFrames: [call('cart-drawer.js')], parent: { callFrames: [call('offers.js?v=2')] } })).toEqual([
    'cart-drawer.js',
    'offers.js',
  ]);
});

test('frames without a file, such as those of the debugger, say nothing', () => {
  expect(names({ callFrames: [call('')] })).toBeNull();
  expect(names({ callFrames: [call(''), call('fees.js')] })).toEqual(['fees.js']);
});

test('a chain without an end is cut', () => {
  const endless: { callFrames: StackTrace['callFrames']; parent?: StackTrace } = { callFrames: [call('a.js')] };
  endless.parent = endless;
  expect(names(endless)).toEqual(['a.js']);
});
