import { signal } from '@preact/signals';
import type { Observation } from '@straight-audit/core';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { assessMadeUp, observe } from '../scenes/journeys.ts';
import { type Assess, createDemo, type Demo, type Shop, STEPS, type Step } from '../src/journey/demo.ts';
import type { LookInput } from '../src/journey/live.ts';
import { followShop } from '../src/journey/shop-frame.ts';

/** A shop that goes one step on each press, and tells the demo, as the real one does. */
const makeShop = (told: () => void) => {
  let step: Step = 'product';
  const looks: LookInput[] = [];
  const go = (next: Step) => {
    const changed = next !== step;
    step = next;
    if (changed) told();
  };
  const shop: Shop = {
    look: (input) => {
      looks.push(input);
      return observe(input.seq, 2, input.visit) as Observation;
    },
    press: () => go(STEPS[STEPS.indexOf(step) + 1] ?? step),
    show: go,
    step: () => step,
    restart: vi.fn(),
  };
  return { shop, looks };
};

describe('demo', () => {
  let demo: Demo;
  let looks: LookInput[];
  let shop: Shop;
  beforeEach(() => {
    demo = createDemo({
      assess: ({ purchase }) => assessMadeUp(purchase?.observations ?? [], 2),
      now: () => new Date(Date.UTC(2026, 11, 23, 10)),
      wait: () => Promise.resolve(),
    });
    ({ shop, looks } = makeShop(() => demo.stepped()));
  });

  test('has nothing to say before the shop opens, and ignores every hand', () => {
    demo.stepped();
    demo.goTo('payment');
    demo.again();
    demo.pull();
    expect(demo.furthest.value).toBe(-1);
    expect(demo.story.value).toBeNull();
    expect(demo.pulled.value).toBe(false);
  });

  test('works before the audit has arrived, which then reads all that was seen', () => {
    const audit = signal<Assess | null>(null);
    demo = createDemo({
      assess: (dossier) => audit.value?.(dossier) ?? null,
      now: () => new Date(0),
      wait: () => Promise.resolve(),
    });
    demo.opened(shop);
    demo.goTo('payment');
    expect(demo.furthest.value).toBe(3);
    expect(demo.assessment.value).toBeNull();
    expect(demo.story.value).toBeNull();
    audit.value = ({ purchase }) => assessMadeUp(purchase?.observations ?? [], 2);
    expect(demo.story.value?.last).toBe(142700);
    expect(demo.story.value?.additions).toHaveLength(2);
  });

  test('looks at the shop after each step and follows the price', () => {
    demo.opened(shop);
    expect(demo.story.value?.last).toBe(129900);
    shop.press();
    expect(demo.step.value).toBe('bag');
    expect(demo.story.value?.last).toBe(139800);
    expect(looks.map(({ seq, host, visit }) => [seq, host, visit])).toEqual([
      [0, 'demo', 'v1'],
      [1, 'demo', 'v1'],
    ]);
  });

  test('goes to any step, and back without recording it twice', () => {
    demo.opened(shop);
    demo.goTo('payment');
    expect(demo.furthest.value).toBe(3);
    expect(looks).toHaveLength(4);
    demo.goTo('bag');
    expect(demo.step.value).toBe('bag');
    expect(looks).toHaveLength(4);
    demo.goTo('payment');
    expect(demo.step.value).toBe('payment');
    expect(demo.story.value?.last).toBe(142700);
  });

  test('a change to the newest step is looked at again', () => {
    demo.opened(shop);
    demo.stepped();
    expect(looks).toHaveLength(2);
    expect(demo.furthest.value).toBe(0);
  });

  test('can only be pulled at the end, and starts over when the shop opens again', () => {
    demo.opened(shop);
    demo.pull();
    expect(demo.pulled.value).toBe(false);
    demo.finish();
    demo.finish();
    demo.pull();
    expect(demo.pulled.value).toBe(true);
    demo.again();
    expect(shop.restart).toHaveBeenCalledOnce();
    demo.opened(makeShop(() => undefined).shop);
    expect(demo.pulled.value).toBe(false);
    expect(demo.furthest.value).toBe(0);
  });

  test('shops for people who will not click, once at a time', async () => {
    demo.opened(shop);
    const first = demo.shopForMe();
    expect(demo.running.value).toBe(true);
    await demo.shopForMe();
    await first;
    expect(demo.running.value).toBe(false);
    expect(demo.step.value).toBe('payment');
  });

  test('gives way when the visitor clicks ahead of it', async () => {
    demo.opened(shop);
    const shopping = demo.shopForMe();
    demo.goTo('payment');
    await shopping;
    expect(looks).toHaveLength(4);
  });
});

describe('shop frame', () => {
  const makeFrame = () => {
    const page = Object.assign(new EventTarget(), {
      getElementById: vi.fn(() => ({ click: () => page.dispatchEvent(new Event('pressed')) })),
    });
    const shopWindow = {
      document: page,
      location: { replace: vi.fn() },
      kapas: { show: vi.fn(), step: () => 'bag' as const },
      straightAudit: { snapshot: vi.fn(({ seq }: LookInput) => observe(seq, 2)) },
    };
    const frame = { contentWindow: shopWindow as unknown, addEventListener: vi.fn() };
    return { frame, page, shopWindow };
  };
  const listen = () => ({ opened: vi.fn<(shop: Shop) => void>(), stepped: vi.fn(), paid: vi.fn() });

  test('opens once for each page the frame shows, and passes on what the shop says', () => {
    const { frame, page, shopWindow } = makeFrame();
    const heard = listen();
    followShop(frame, '/shop/', heard);
    const load = frame.addEventListener.mock.calls[0]?.[1] as () => void;
    load();
    expect(heard.opened).toHaveBeenCalledOnce();
    page.dispatchEvent(new Event('kapas:step'));
    page.dispatchEvent(new Event('kapas:pay'));
    expect(heard.stepped).toHaveBeenCalledOnce();
    expect(heard.paid).toHaveBeenCalledOnce();

    const shop = heard.opened.mock.calls[0]?.[0];
    expect(shop?.step()).toBe('bag');
    expect(shop?.look({ seq: 1, host: 'demo', visit: 'v1', at: '2026-12-23T10:00:00.000Z' }).rows).toHaveLength(3);
    const pressed = vi.fn();
    page.addEventListener('pressed', pressed);
    shop?.press();
    expect(pressed).toHaveBeenCalledOnce();
    shop?.show('product');
    expect(shopWindow.kapas.show).toHaveBeenCalledWith('product');
    shop?.restart();
    expect(shopWindow.location.replace).toHaveBeenCalledWith('/shop/');
  });

  test('waits for a shop that is not there yet, and refuses what is not an observation', () => {
    const { frame, shopWindow } = makeFrame();
    const heard = listen();
    followShop({ ...frame, contentWindow: null }, '/shop/', heard);
    expect(heard.opened).not.toHaveBeenCalled();
    shopWindow.straightAudit.snapshot.mockReturnValue({ rows: 'many' } as never);
    followShop(frame, '/shop/', heard);
    const shop = heard.opened.mock.calls[0]?.[0];
    expect(() => shop?.look({ seq: 0, host: 'demo', visit: 'v1', at: '' })).toThrow();
  });
});
