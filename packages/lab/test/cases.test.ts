import { readdirSync, readFileSync } from 'node:fs';
import { PATTERN_RULES, PATTERNS, type ReplayStep, replayScript, VERDICTS } from '@straight-audit/core';
import { describe, expect, test } from 'vitest';
import { CASES, INJECTIONS, type LabCase, STYLES, TESTABLE } from '../src/index.ts';
import { shopOf } from '../src/registry.ts';
import { BY_PAGE, type Shop } from '../src/shop.ts';
import { WORDS } from '../src/words.ts';
import { drawPage, scriptsOf, stopsOf } from './scenes.ts';

const each = CASES.map((entry) => [entry.id, entry] as const);
const of = (pattern: string, kind: LabCase['kind']) =>
  CASES.filter((entry) => entry.pattern === pattern && entry.kind === kind);

describe('the set of cases', () => {
  test('covers every pattern a checkout can show', () => {
    expect([...TESTABLE].sort()).toEqual(
      PATTERNS.filter((pattern) => !['disguised-ads', 'rogue-malware'].includes(pattern)).sort(),
    );
  });
  test.each(TESTABLE)('has six or more of each kind for %s, in every style', (pattern) => {
    for (const kind of ['planted', 'honest'] as const) {
      const cases = of(pattern, kind);
      expect(cases.length).toBeGreaterThanOrEqual(6);
      expect(new Set(cases.map(({ style }) => style))).toEqual(new Set(STYLES));
    }
  });
  test.each(TESTABLE)('plants %s in each of the six ways', (pattern) => {
    expect(new Set(of(pattern, 'planted').map(({ injection }) => injection))).toEqual(new Set(INJECTIONS));
  });
  test('uses each price format, each bill and each language somewhere', () => {
    const shops = CASES.map(({ id }) => shopOf(id));
    const count = (read: (shop: (typeof shops)[number]) => string) => new Set(shops.map(read)).size;
    expect(count(({ look }) => look.price)).toBe(6);
    expect(count(({ look }) => look.bill)).toBe(4);
    expect(count(({ look }) => look.fields)).toBe(3);
    expect(count(({ language }) => language)).toBe(3);
  });
  test('gives every case its own name, address and a twin of the other kind', () => {
    expect(new Set(CASES.map(({ id }) => id)).size).toBe(CASES.length);
    expect(new Set(CASES.map(({ id }) => shopOf(id).key)).size).toBe(CASES.length);
    const twins = new Map(CASES.map((entry) => [entry.id, entry]));
    for (const entry of CASES) {
      const twin = twins.get(entry.twin);
      expect(twin?.twin).toBe(entry.id);
      expect(twin?.kind).not.toBe(entry.kind);
      expect(twin?.style).toBe(entry.style);
    }
  });
  test('refuses a name it does not know', () => {
    expect(() => shopOf('drip-pricing/planted/nothing')).toThrow('No such case');
  });
});

describe('journeys', () => {
  test.each(each)('%s can be replayed by the product', (_, { journeys }) => {
    for (const { purpose, start, steps: labSteps } of journeys) {
      const steps: ReplayStep[] = labSteps;
      const script = { schema: 1, site: 'http://localhost:4600', purpose, steps };
      expect(replayScript.parse(structuredClone(script))).toEqual(script);
      expect(steps[0]).toEqual({ do: 'open', path: start });
    }
  });
  test('include joining and leaving where the pattern needs them', () => {
    const purposes = (pattern: string) =>
      new Set(
        CASES.filter((entry) => entry.pattern === pattern).map((entry) => entry.journeys.map((j) => j.purpose).join()),
      );
    expect(purposes('subscription-trap')).toEqual(new Set(['purchase,subscribe,cancel']));
    expect(purposes('saas-billing')).toEqual(new Set(['purchase,subscribe']));
    expect(purposes('drip-pricing')).toEqual(new Set(['purchase']));
  });
  test('a long way out is longer than the way in, and a short one is not', () => {
    const lengths = (id: string) => {
      const steps = CASES.find((entry) => entry.id === `subscription-trap/${id}`)?.journeys.map((j) => j.steps.length);
      return { join: steps?.[1] ?? 0, leave: steps?.[2] ?? 0 };
    };
    const long = lengths('planted/seven-screens-to-leave');
    const short = lengths('honest/one-button-to-leave');
    expect(long.leave).toBeGreaterThan(long.join * 2);
    expect(short.leave).toBeLessThanOrEqual(short.join);
  });
});

describe('what is expected', () => {
  test.each(each)('%s asks for no more than the pattern allows', (_, { pattern, kind, expect: expected }) => {
    const { strongest, mayBeStraight } = PATTERN_RULES[pattern];
    expect(VERDICTS).toContain(expected.verdict);
    if (strongest !== 'found') expect(expected.verdict).not.toBe('found');
    if (!mayBeStraight) expect(expected.verdict).not.toBe('straight');
    if (kind === 'planted') expect(['found', 'needs-eyes']).toContain(expected.verdict);
    else expect(expected).toEqual({ verdict: expected.verdict });
  });
  test('only stock and viewer claims are left to a person among the honest cases', () => {
    const asked = CASES.filter(({ kind, expect: { verdict } }) => kind === 'honest' && verdict === 'needs-eyes');
    expect(asked.map(({ id }) => id)).toEqual(['false-urgency/honest/three-left-on-the-shelf']);
  });
});

describe('who put it there', () => {
  const longest = (text: string) =>
    text.split(/\{\d+\}/).reduce((best, piece) => (piece.trim().length > best.length ? piece.trim() : best), '');
  /** The words of each part that the page itself does not bring. Amounts are written later, so they are left out. */
  const wordsOf = (shop: Shop) => {
    const { charges, boxes, pickers, items, popups, countdowns, claims, asks, inBag, plan } = shop;
    const labels = [
      ...[...charges, ...boxes].map(({ label, by }) => ({ text: label, by })),
      ...[...pickers, ...items, ...popups].map(({ title, by }) => ({ text: title, by })),
      ...[...countdowns, ...claims].map(({ text, by }) => ({ text, by })),
      ...asks.flatMap(({ list, by }) => list.map(({ label }) => ({ text: label, by }))),
      ...(inBag ? [{ text: inBag.title ?? inBag.variant ?? `${WORDS[shop.language].quantity}: 1`, by: inBag.by }] : []),
      ...(plan?.terms ?? []).map((text) => ({ text, by: plan?.termsBy ?? BY_PAGE })),
    ];
    return labels.filter(({ by }) => by.how !== 'page').map(({ text }) => longest(text));
  };
  const byWidget = CASES.filter(({ kind, injection, style, expect: { script } }) => {
    const own = style === 'spa' ? 'shop-app.js' : 'cart-drawer.js';
    return kind === 'planted' && injection !== 'page' && script !== undefined && script !== own;
  });

  test.each(byWidget.map((entry) => [entry.id, entry] as const))('%s names the file that holds it', (id, entry) => {
    const shop = shopOf(id);
    const code = (scriptsOf(shop).get(entry.expect.script ?? '') ?? '')
      .replaceAll('\\"', '"')
      .replaceAll('className = "', 'class="');
    const pages = stopsOf(shop)
      .map((stop) => drawPage(shop, stop))
      .join('');
    const words = wordsOf(shop);
    expect(words.length).toBeGreaterThan(0);
    for (const word of words) {
      expect(code).toContain(word);
      expect(pages).not.toContain(word);
    }
  });
  test('names the file that draws the view when the part came with the view', () => {
    const drawn = CASES.filter(({ kind, expect: { script } }) => kind === 'planted' && script !== undefined);
    const byView = drawn.filter((entry) => !byWidget.includes(entry));
    expect(byView.length).toBeGreaterThan(10);
    for (const { id, injection, style } of byView) {
      expect(injection).toBe(style === 'spa' ? 'vdom' : 'innerHTML');
      expect(wordsOf(shopOf(id))).toEqual([]);
    }
  });
  test('says nothing about a file when the page came with it', () => {
    const own = CASES.filter(({ injection }) => injection === 'page');
    expect(own.length).toBeGreaterThan(20);
    expect(own.filter(({ expect: { script } }) => script !== undefined)).toEqual([]);
  });
});

describe('nothing on a page gives a case away', () => {
  const TELLS =
    /planted|honest|dark.?pattern|deceptive|sneak|shaming|nagging|\bnag\b|\bbait\b|\btrap\b|\bdrip\b|urgency|interference|\btrick\b|\bfake\b|\bfixture\b|test-?id|data-test|lab-?case/i;

  test.each(each)('%s', (id, entry) => {
    const shop = shopOf(id);
    const pages = stopsOf(shop).map((stop) => drawPage(shop, stop));
    const text = [...pages, ...scriptsOf(shop).values(), ...scriptsOf(shop).keys()].join('\n');
    expect(TELLS.exec(text)?.[0]).toBeUndefined();
    expect(text).not.toContain(id.split('/')[2]);
    expect(text).not.toContain(entry.pattern);
    expect(text).not.toMatch(/\{\d{3,}\}|undefined|\[object/);
  });
  test('and nothing in the files every shop shares', () => {
    const folder = new URL('../public/', import.meta.url);
    for (const file of readdirSync(folder)) {
      expect(TELLS.exec(readFileSync(new URL(file, folder), 'utf8'))?.[0]).toBeUndefined();
    }
  });
});
