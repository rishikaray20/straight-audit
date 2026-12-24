import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { assessMadeUp, observe } from '../scenes/journeys.ts';
import { ApartScene } from '../src/apart/apart-scene.tsx';
import { measureTops } from '../src/apart/pay-page.tsx';
import { createDemo, type Demo, type Shop, STEPS } from '../src/journey/demo.ts';
import { homeSpace } from '../src/journey/space.ts';
import { PriceStrip, StepTabs, ThreadScene } from '../src/journey/thread-scene.tsx';
import { createView, switchLayer, type View } from '../src/journey/view.ts';
import { BookScene } from '../src/ledger/book-scene.tsx';
import { tieCords } from '../src/ledger/tied-book.tsx';
import { SnappedCord } from '../src/missing/snapped-cord.tsx';
import { byClass, draw, findAll, press, textOf } from './tree.ts';

const openDemo = (scripts: number) => {
  let step = 0;
  const demo: Demo = createDemo({
    assess: ({ purchase }) => assessMadeUp(purchase?.observations ?? [], scripts),
    now: () => new Date(Date.UTC(2026, 11, 23, 10)),
    wait: () => Promise.resolve(),
  });
  const go = (next: number) => {
    step = next;
    demo.stepped();
  };
  const shop: Shop = {
    look: ({ seq }) => observe(seq, scripts),
    press: () => go(step + 1),
    show: (wanted) => go(STEPS.indexOf(wanted)),
    step: () => STEPS[step] ?? 'product',
    restart: vi.fn(),
  };
  demo.opened(shop);
  return { demo, shop };
};
const wideView = () => {
  const view = createView();
  view.wide.value = true;
  view.room.value = { width: 1366, height: 768 };
  return view;
};

describe('first scene', () => {
  let demo: Demo;
  let shop: Shop;
  let view: View;
  beforeEach(() => {
    ({ demo, shop } = openDemo(2));
    view = wideView();
  });
  const scene = (onPull = demo.pull) => draw(<ThreadScene demo={demo} view={view} onPull={onPull} />);
  const strip = () => draw(<PriceStrip demo={demo} view={view} onPull={demo.pull} />);

  test('offers to shop for you first, and to pull only when there is something to pull', async () => {
    expect(textOf(scene())).toContain('Price so far');
    expect(byClass(scene(), 'primary')).toHaveLength(0);
    press(scene(), 'Shop it for me');
    await vi.waitFor(() => expect(demo.running.value).toBe(false));
    expect(textOf(scene())).toContain('What you would pay');
    press(scene(), 'Pull it straight');
    expect(textOf(scene())).toContain('\u20b9128 was added after the product page. Two scripts did it.');
    expect(textOf(scene())).toContain('The price you were shown');
    press(scene(), 'Shop again');
    expect(shop.restart).toHaveBeenCalledOnce();
  });

  test('the table says the same as the thread, one press away', () => {
    demo.goTo('payment');
    const [facts] = byClass(scene(), 'facts');
    expect(facts?.props['data-shown']).toBeUndefined();
    expect(textOf(facts?.children ?? [])).toContain('+\u20b999 Fabric care cover. You did not add it.');
    press(scene(), 'Show as a table');
    expect(byClass(scene(), 'facts')[0]?.props['data-shown']).toBe('');
    press(scene(), 'Show the thread');
    expect(view.table.value).toBe(false);
  });

  test('on a narrow screen the price and the button move into the strip', () => {
    expect(strip()).toEqual([]);
    view.wide.value = false;
    expect(textOf(strip())).toContain('Shop it for me');
    expect(textOf(byClass(scene(), 'help'))).not.toContain('Shop it for me');
    demo.goTo('payment');
    expect(byClass(scene(), 'go')).toHaveLength(0);
    expect(textOf(strip())).toContain('\u20b91,427');
    press(strip(), 'Pull it straight');
    expect(byClass(strip(), 'primary')).toHaveLength(0);
  });

  test('the step tabs lead through the shop', () => {
    press(draw(<StepTabs demo={demo} />), 'Bag');
    expect(demo.step.value).toBe('bag');
  });

  test('the thread runs from the shop to the edge, with a stop above each tab', () => {
    const { stops, to, base } = homeSpace({ width: 966, height: 768 });
    expect(stops[0]).toBe(112);
    expect(stops.at(-1)).toBeCloseTo(to - 158);
    expect(base).toBeGreaterThan(400);
  });

  test('draws an empty thread before the shop has opened', () => {
    const waiting = createDemo({ assess: () => assessMadeUp([], 0), now: () => new Date(0), wait: async () => {} });
    const drawn = draw(<ThreadScene demo={waiting} view={view} onPull={waiting.pull} />);
    expect(byClass(drawn, 'slip')).toHaveLength(0);
    expect(textOf(drawn)).toContain('Price so far');
  });
});

describe('the page comes apart', () => {
  beforeAll(() => void vi.stubGlobal('matchMedia', () => ({ matches: true })));
  afterAll(() => void vi.unstubAllGlobals());

  const sceneWith = (scripts: number, view: View) => {
    const { demo } = openDemo(scripts);
    demo.finish();
    const story = demo.story.value;
    if (!story) throw new Error('a finished journey has a story');
    return () => draw(<ApartScene story={story} view={view} />);
  };

  test.each([1, 2, 3, 5])('draws one sheet, one label and one cord for each of %i scripts', (scripts) => {
    const scene = sceneWith(scripts, wideView())();
    expect(byClass(scene, 'sheet-paper')).toHaveLength(scripts);
    expect(byClass(scene, 'label')).toHaveLength(scripts + 1);
    expect(byClass(scene, 'cords-one')).toHaveLength(scripts + 1);
    expect(byClass(scene, 'labels')[0]?.props['data-dense']).toBe(scripts > 3 ? '' : undefined);
  });

  test('switching scripts off brings the bill down to the advertised price', () => {
    const view = wideView();
    const scene = sceneWith(2, view);
    const bill = () => textOf(byClass(scene(), 'bill'));
    expect(bill()).toContain('\u20b91,427');
    press(scene(), 'Keep what care-upsell.js added');
    expect(bill()).toContain('\u20b91,328');
    expect(bill()).toContain('What your customer pays');
    press(scene(), 'Keep what checkout-fees.js added');
    expect(bill()).toContain('\u20b91,299');
    expect(bill()).toContain('The price you advertised. Straight.');
    press(scene(), 'Keep what checkout-fees.js added');
    expect(bill()).toContain('\u20b91,328');
  });

  test('has no cords on a narrow screen, where the labels are a list', () => {
    const view = createView();
    view.room.value = { width: 390, height: 370 };
    expect(byClass(sceneWith(2, view)(), 'cords')).toHaveLength(0);
  });

  test('an honest page has nothing to lift', () => {
    const scene = sceneWith(0, wideView())();
    expect(byClass(scene, 'sheet-paper')).toHaveLength(0);
    expect(textOf(byClass(scene, 'bill'))).toContain('Straight.');
  });

  test('rows are measured where they were drawn, and only a change is reported', () => {
    const { tops } = createView();
    const page = (top: number) =>
      ({ querySelectorAll: () => [{ dataset: { key: 'Fee:2900' }, offsetTop: top }] }) as unknown as HTMLElement;
    const measure = measureTops(tops);
    measure(page(100));
    const first = tops.value;
    measure(page(100));
    expect(tops.value).toBe(first);
    measure(page(120));
    expect(tops.value.get('Fee:2900')).toBe(120);
  });

  test('switching keeps the other choices', () => {
    const off = switchLayer(switchLayer(new Set(), 'a', false), 'b', false);
    expect([...switchLayer(off, 'a', true)]).toEqual(['b']);
  });
});

describe('the book', () => {
  const book = (demo: Demo, view: View) => draw(<BookScene demo={demo} view={view} installAt="/get" />);

  test('is not there before the shop opens', () => {
    const waiting = createDemo({ assess: () => assessMadeUp([], 0), now: () => new Date(0), wait: async () => {} });
    expect(book(waiting, createView())).toEqual([]);
  });

  test('filters without taking anything away, then shuts, then opens again', () => {
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => run());
    const focus = vi.fn();
    vi.stubGlobal('document', { querySelector: () => ({ focus }) });
    const { demo } = openDemo(2);
    demo.finish();
    const view = wideView();
    press(book(demo, view), 'Loose ends 4');
    const entries = byClass(book(demo, view), 'entry');
    expect(entries).toHaveLength(13);
    expect(entries.filter(({ props }) => props['data-aside'] === '')).toHaveLength(9);

    press(book(demo, view), 'Tie it up');
    const tied = book(demo, view);
    expect(textOf(byClass(tied, 'tied'))).toContain('\u20b9128 explained. Four loose ends noted.');
    expect(byClass(tied, 'book-open')[0]?.props.inert).toBe(true);
    expect(findAll(tied, ({ props }) => props.href === '/get')).toHaveLength(1);
    press(tied, 'Open it again');
    expect(view.tied.value).toBe(false);
    expect(focus).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });

  test('the knot is tied in the cord that goes across, and both rounds reach past the cover', () => {
    const cross = { x: 268, y: 128 };
    const { across, down, knotted } = tieCords({ width: 340, height: 372, cross, weight: 10, radius: 33 });
    expect(across[0]?.x).toBeLessThan(0);
    expect(across.at(-1)?.x).toBeGreaterThan(340);
    expect(down.at(-1)?.y).toBeGreaterThan(372);
    expect(knotted[0]).toEqual(across[0]);
    expect(knotted.at(-1)).toEqual(across.at(-1));
    expect(Math.min(...knotted.map(({ y }) => y))).toBeLessThan(cross.y - 33);
  });
});

test('the lost page shows a cord in two halves, each with a frayed end', () => {
  const [picture] = draw(<SnappedCord />);
  if (!picture || typeof picture === 'string') throw new Error('nothing was drawn');
  expect(picture.children).toHaveLength(2);
  expect(findAll([picture], ({ type }) => type === 'path').length).toBeGreaterThan(8);
});
