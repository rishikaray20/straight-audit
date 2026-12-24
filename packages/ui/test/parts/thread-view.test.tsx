import type { Paise } from '@straight-audit/core';
import { type ComponentChildren, render } from 'preact';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
  type AcrossSpace,
  planAcross,
  planDown,
  poseAcross,
  poseDown,
  QuietButton,
  type ThreadStop,
  ThreadView,
  type ThreadViewProps,
  type ViewSize,
} from '../../src/parts/index.ts';
import '../../src/tokens.css';

const rupees = (amount: number) => (amount * 100) as Paise;
const host = document.createElement('div');
document.body.append(host);
const show = (view: ComponentChildren) => render(view, host);
const find = (selector: string): HTMLElement => {
  const element = host.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`nothing matches ${selector}`);
  return element;
};
afterEach(() => render(null, host));

const across = ({ width, height }: ViewSize): AcrossSpace => ({
  base: Math.round(height * 0.55),
  stops: [80, 280, 480, 680],
  to: width - 40,
  reach: 100,
  weight: 9,
  knotRadius: 30,
  slipsFrom: 0,
  slipSize: 200,
});
const steps = [
  { total: 129900, added: [] },
  { total: 139800, added: [{ id: 'cover', amount: 9900 }] },
  { total: 142700, added: [{ id: 'fee', amount: 2900 }] },
];

describe('thread plan', () => {
  test('across: hangs each slip near its knot and inside the box', () => {
    const { shape, route, slips } = planAcross(steps, { width: 900, height: 500 }, across({ width: 900, height: 500 }));
    expect(shape).toMatchObject({ axis: 'across', from: 0, to: 860, base: 275 });
    expect(route.knots.map(({ id }) => id)).toEqual(['cover', 'fee']);
    expect([...slips.keys()]).toEqual(['cover', 'fee']);
    for (const { start, size } of slips.values()) expect((start ?? 0) + size).toBeLessThanOrEqual(860);
    // Pushed aside by its neighbour, it is tied at its edge. Stopped by the box, it is tied further in.
    expect(slips.get('fee')).toMatchObject({ start: 460, hole: 34 });
    const narrow = planAcross(steps, { width: 640, height: 500 }, across({ width: 640, height: 500 }));
    expect(narrow.slips.get('fee')).toMatchObject({ start: 400, hole: 80 });
  });

  test('down: goes where the page put its words', () => {
    const slips = new Map([
      ['cover', 130],
      ['fee', 330],
    ]);
    const { shape, route } = planDown(steps, { height: 600, stops: [30, 130, 330], slips });
    expect(shape.axis).toBe('down');
    expect(shape.to).toBeLessThan(600);
    expect(route.knots.map(({ along }) => along)).toEqual([130, 330]);
    expect(route.knots[1]?.off).toBeGreaterThan(route.knots[0]?.off ?? 0);
  });

  test('a slip that had to move aside hangs lower on a longer string', () => {
    const place = { x: 300, y: 200, drift: 0, fall: 0, turn: 0 };
    const under = poseAcross(place, 266, 34);
    const aside = poseAcross(place, 180, 34);
    expect(under.string.turn).toBeCloseTo(0);
    expect(aside.string.length).toBeGreaterThan(under.string.length);
    expect(aside.string.turn).toBeLessThan(0);
    expect(poseDown(place, 340).string.turn).toBeCloseTo(Math.PI / 2);
    // From the side the string always reaches the knot, however far the cord has moved out.
    const reach = (x: number) => poseDown({ ...place, x }, 340).string.length + x;
    expect(reach(300)).toBeCloseTo(reach(312));
  });
});

const stops: readonly ThreadStop[] = [
  { id: 'product', name: 'Product', total: 129900, slips: [] },
  {
    id: 'bag',
    name: 'Bag',
    total: 139800,
    slips: [{ id: 'cover', amount: rupees(99), says: 'Fabric care cover', by: 'Put there by care-upsell.js.' }],
  },
  { id: 'address', name: 'Address', total: 139800, slips: [] },
  {
    id: 'payment',
    name: 'Payment',
    total: 142700,
    slips: [{ id: 'fee', amount: rupees(29), says: 'Platform fee', by: 'Put there by checkout-fees.js.' }],
  },
];

describe('thread view', () => {
  let pulls = 0;
  const view = (props: Partial<ThreadViewProps> = {}) => (
    <ThreadView
      stops={stops}
      axis="across"
      phase="tied"
      end="can-be-pulled"
      across={across}
      onPull={() => {
        pulls++;
      }}
      {...props}
    >
      <b>price</b>
    </ThreadView>
  );
  const boxOf = (selector: string) => find(selector).getBoundingClientRect();
  beforeEach(() => {
    pulls = 0;
    host.style.cssText = 'width:900px;height:500px';
  });

  /** Gives the view a size, and drives it as a page would. */
  const Sized = ({ children, width = 900 }: { children: ComponentChildren; width?: number }) => (
    <div style={{ width: `${width}px` }}>
      <style>{'.thread[data-axis="across"] { height: 500px; }'}</style>
      {children}
    </div>
  );

  test('shows every slip as text, near its knot, and the price above the end of the cord', async () => {
    show(<Sized>{view()}</Sized>);
    await expect.poll(() => find('[data-for="fee"]').style.transform).toContain('translate3d');
    await expect.poll(() => boxOf('[data-for="fee"]').left).toBeGreaterThan(500);
    expect(find('[data-for="cover"]').textContent).toContain('Put there by care-upsell.js.');
    const [cover, fee] = [boxOf('[data-for="cover"]'), boxOf('[data-for="fee"]')];
    expect(cover.right).toBeLessThan(fee.left);
    const cordEnd = Number.parseFloat(find('.thread').style.getPropertyValue('--thread-end'));
    expect(cordEnd).toBeLessThan(275);
    expect(boxOf('.thread-price').bottom - boxOf('.thread').top).toBeLessThan(cordEnd);
  });

  test('a pull drops every slip out of sight and lays the price at the first one', async () => {
    show(<Sized>{view()}</Sized>);
    await expect.poll(() => find('[data-for="fee"]').style.transform).toContain('translate3d');
    show(<Sized>{view({ phase: 'pulled' })}</Sized>);
    expect(find('.thread').style.getPropertyValue('--thread-end')).toBe('275.0px');
    await expect.poll(() => host.querySelectorAll('[data-gone]').length, { timeout: 8000 }).toBe(2);
    expect(getComputedStyle(find('[data-for="fee"]')).visibility).toBe('hidden');
    expect(getComputedStyle(find('.thread-handle')).display).toBe('none');
  });

  test('ties itself again for a new journey, and starts over when the axis changes', async () => {
    show(<Sized>{view({ phase: 'pulled' })}</Sized>);
    await expect.poll(() => host.querySelectorAll('[data-gone]').length, { timeout: 8000 }).toBe(2);
    show(<Sized>{view()}</Sized>);
    await expect.poll(() => host.querySelectorAll('[data-gone]').length).toBe(0);
    show(<Sized width={360}>{view({ axis: 'down' })}</Sized>);
    await expect
      .poll(() => find('[data-for="fee"] .slip-string').style.getPropertyValue('--string-turn'))
      .toBe('1.57rad');
    const [cover, fee] = [boxOf('[data-for="cover"]'), boxOf('[data-for="fee"]')];
    expect(cover.bottom).toBeLessThan(fee.top);
    expect(fee.right).toBeLessThanOrEqual(boxOf('.thread').right);
  });

  test('out of sight it goes to the end at once, where nothing has to move', async () => {
    show(<Sized>{view()}</Sized>);
    await expect.poll(() => find('[data-for="fee"]').style.transform).toContain('translate3d');
    host.style.marginTop = '4000px';
    const seen = new Promise<boolean>((resolve) => {
      const watcher = new IntersectionObserver(([entry]) => {
        if (entry?.isIntersecting !== false) return;
        watcher.disconnect();
        requestAnimationFrame(() => resolve(true));
      });
      watcher.observe(find('.thread'));
    });
    await seen;
    show(<Sized>{view({ phase: 'pulled' })}</Sized>);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    host.style.marginTop = '';
    expect(host.querySelectorAll('[data-gone]')).toHaveLength(2);
  });

  test('lays the cord again when its box changes size', async () => {
    show(<Sized>{view()}</Sized>);
    await expect.poll(() => boxOf('[data-for="fee"]').left).toBeGreaterThan(500);
    const canvas = host.querySelector('canvas');
    await expect.poll(() => canvas?.width).toBeGreaterThan(800);
    show(<Sized width={760}>{view()}</Sized>);
    await expect.poll(() => canvas?.width).toBeLessThan(800);
    expect(boxOf('[data-for="fee"]').right).toBeLessThanOrEqual(boxOf('.thread').right);
  });

  test('has nothing to take hold of until the journey is over, then the end can be pulled', async () => {
    show(<Sized>{view({ end: 'fixed', stops: stops.map((stop) => ({ ...stop, total: null, slips: [] })) })}</Sized>);
    expect(getComputedStyle(find('.thread-handle')).display).toBe('none');
    show(<Sized>{view()}</Sized>);
    const handle = find('.thread-handle');
    expect(getComputedStyle(handle).display).not.toBe('none');
    handle.setPointerCapture = () => undefined;
    const { left, top } = handle.getBoundingClientRect();
    const send = (type: string) =>
      handle.dispatchEvent(new PointerEvent(type, { clientX: left + 20, clientY: top + 20, bubbles: true }));
    send('pointerdown');
    send('pointerup');
    expect(pulls).toBe(1);
  });
});

describe('quiet button', () => {
  test('says when it opens something and when it is still busy, and can be reached all the time', () => {
    let presses = 0;
    const press = () => {
      presses++;
    };
    show(<QuietButton label="Show as a table" onPress={press} expanded={false} busy />);
    const button = find('button');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    button.click();
    expect(presses).toBe(1);
    expect(button.offsetHeight).toBeGreaterThanOrEqual(44);
  });
});
