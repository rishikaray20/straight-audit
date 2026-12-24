import { afterEach, describe, expect, test } from 'vitest';
import {
  bindHands,
  brushSpeed,
  createThread,
  leanTowards,
  planRoute,
  readInks,
  type Thread,
  type ThreadFrame,
  type ThreadOptions,
} from '../../src/thread/index.ts';
import '../../src/tokens.css';

const shape = { axis: 'across', from: 0, to: 700, base: 200, weight: 9, floor: 300 } as const;
const space = { stops: [100, 500], base: 200, towards: -1, reach: 100, knotRadius: 32 } as const;
const route = planRoute(
  [
    { total: 1000, added: [] },
    { total: 1100, added: [{ id: 'fee', amount: 100 }] },
  ],
  space,
);

/** A clock turned by hand, so no test waits for real time. */
const handClock = () => {
  let waiting: ((now: number) => void) | null = null;
  let now = 0;
  return {
    clock: {
      request: (draw: (now: number) => void) => {
        waiting = draw;
        return 1;
      },
      cancel: () => {
        waiting = null;
      },
    },
    turn: (frames: number, frameMs = 1000 / 60) => {
      for (let count = 0; count < frames && waiting; count++) {
        const draw = waiting;
        waiting = null;
        now += frameMs;
        draw(now);
      }
    },
  };
};

const canvases: HTMLCanvasElement[] = [];
const setUp = (options: Partial<ThreadOptions> = {}) => {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:760px;height:400px';
  document.body.replaceChildren(canvas);
  canvases.push(canvas);
  const frames: ThreadFrame[] = [];
  const { clock, turn } = handClock();
  const thread = createThread(canvas, {
    shape,
    motion: 'in-place',
    clock,
    random: () => 0.5,
    onFrame: (frame) => frames.push(frame),
    ...options,
  });
  return { canvas, thread, turn, frames };
};
afterEach(() => {
  for (const canvas of canvases.splice(0)) canvas.remove();
});

/** How many pixels carry ink in a box of the canvas. */
const inkIn = (canvas: HTMLCanvasElement, x: number, y: number, w: number, h: number) => {
  const scale = canvas.width / canvas.clientWidth;
  const data = canvas.getContext('2d')?.getImageData(x * scale, y * scale, w * scale, h * scale).data ?? [];
  let count = 0;
  for (let index = 3; index < data.length; index += 4) if ((data[index] ?? 0) > 100) count++;
  return count / (w * h * scale * scale);
};

const settleDown = (thread: Thread, turn: (frames: number) => void) => {
  turn(900);
  expect(thread.asleep()).toBe(true);
};

describe('live thread', () => {
  test('reads its colours from the page, and still draws where there are none', () => {
    const { canvas } = setUp();
    expect(readInks(canvas).thread).toContain('oklch');
    canvas.style.setProperty('--thread', ' ');
    expect(readInks(canvas).thread).toBe('currentcolor');
  });

  test('draws the cord, then sleeps until something moves it', () => {
    const { canvas, thread, turn, frames } = setUp();
    settleDown(thread, turn);
    expect(inkIn(canvas, 40, 200, 40, 5)).toBeGreaterThan(0.9);
    const drawn = frames.length;
    turn(20);
    expect(frames).toHaveLength(drawn);
    thread.pluck(350, 9);
    expect(thread.asleep()).toBe(false);
    settleDown(thread, turn);
  });

  test('carries a slip under its knot, then lets it fall out of the picture', () => {
    const { canvas, thread, turn, frames } = setUp();
    thread.follow(route);
    settleDown(thread, turn);
    const slip = frames.at(-1)?.slips[0];
    expect(slip).toMatchObject({ id: 'fee', gone: false });
    expect(slip?.x).toBe(500);
    expect(slip?.y).toBeCloseTo(120, 0);
    expect(inkIn(canvas, 470, 60, 60, 60)).toBeGreaterThan(0.2);
    thread.pull();
    settleDown(thread, turn);
    expect(frames.at(-1)).toMatchObject({ pulled: true, slips: [{ gone: true }] });
    expect(inkIn(canvas, 470, 60, 60, 60)).toBe(0);
    expect(inkIn(canvas, 470, 197, 60, 6)).toBeGreaterThan(0.9);
  });

  test('a still thread shows each end state without moving', () => {
    const { thread, turn, frames } = setUp({ motion: 'still' });
    thread.follow(route);
    turn(1);
    expect(frames.at(-1)?.slips[0]?.turn).toBeCloseTo(0, 1);
    thread.pluck(300, 9);
    thread.pull();
    turn(1);
    expect(frames.at(-1)?.slips[0]?.gone).toBe(true);
  });

  test('drops detail on a slow machine and never the cord or its knots', () => {
    const { canvas, thread, turn } = setUp();
    thread.follow(route);
    turn(2);
    turn(12, 50);
    expect(thread.quality()).toBe('one-to-one');
    turn(900);
    expect(canvas.width).toBe(760);
    expect(inkIn(canvas, 470, 60, 60, 60)).toBeGreaterThan(0.2);
    thread.pull();
    turn(30, 50);
    expect(thread.asleep()).toBe(false);
  });

  test('runs in, can be skipped, can be laid again and can be stopped', () => {
    const { canvas, thread, turn } = setUp({ motion: 'run-in' });
    turn(5);
    expect(inkIn(canvas, 600, 190, 60, 20)).toBe(0);
    thread.skipRunIn();
    turn(2);
    expect(inkIn(canvas, 600, 190, 60, 20)).toBeGreaterThan(0.3);
    thread.lay({ ...shape, base: 150 }, planRoute([{ total: 1000, added: [] }], { ...space, base: 150 }));
    turn(1);
    expect(thread.end().y).toBeCloseTo(150, 0);
    thread.follow(route);
    thread.stop();
    expect(thread.asleep()).toBe(true);
    thread.stop();
  });

  test('runs down the page with the same rules', () => {
    const down = { ...shape, axis: 'down', to: 340, base: 60 } as const;
    const { canvas, thread, turn } = setUp({ shape: down });
    settleDown(thread, turn);
    expect(thread.end()).toMatchObject({ y: 340 });
    expect(inkIn(canvas, 57, 100, 6, 100)).toBeGreaterThan(0.9);
    thread.follow(
      planRoute(
        [
          { total: 10, added: [] },
          { total: 11, added: [{ id: 'a', amount: 1 }] },
        ],
        {
          stops: [40, 200],
          base: 60,
          towards: 1,
          reach: 80,
          knotRadius: 24,
        },
      ),
    );
    settleDown(thread, turn);
    expect(thread.end().x).toBeGreaterThan(130);
  });

  test('uses the browser clock when none is given', async () => {
    const { frames } = setUp({ clock: undefined, random: undefined });
    await expect.poll(() => frames.length).toBeGreaterThan(1);
  });
});

describe('hands', () => {
  const pointer = (type: string, x: number, y: number, pointerType: string) =>
    new PointerEvent(type, { clientX: x, clientY: y, pointerType, bubbles: true, cancelable: true });
  const ready = () => {
    const set = setUp();
    const handle = document.createElement('span');
    // A made-up pointer cannot be captured, so the test notes that it was asked for.
    const captured: number[] = [];
    handle.setPointerCapture = (id) => captured.push(id);
    document.body.append(handle);
    let pulls = 0;
    const release = bindHands(set.thread, {
      axis: 'across',
      canvas: set.canvas,
      ground: document.body,
      handle,
      onPull: () => {
        pulls++;
        set.thread.pull();
      },
    });
    settleDown(set.thread, set.turn);
    const { left, top } = set.canvas.getBoundingClientRect();
    const send = (type: string, x: number, y: number, target: HTMLElement = document.body, kind = 'mouse') =>
      target.dispatchEvent(pointer(type, left + x, top + y, kind));
    return { ...set, send, release, handle, captured, pulls: () => pulls };
  };

  test('know when the cord was crossed, and how close the end is', () => {
    expect(brushSpeed('across', { x: 5, y: 10 }, { x: 5, y: 4 }, { x: 5, y: 16 })).toBe(12);
    expect(brushSpeed('across', { x: 5, y: 10 }, { x: 5, y: 4 }, { x: 5, y: 9 })).toBeNull();
    expect(leanTowards('across', { x: 0, y: 0 }, { x: 0, y: 30 })).toBeGreaterThan(5);
    expect(leanTowards('across', { x: 0, y: 0 }, { x: 0, y: 130 })).toBe(0);
  });

  test('brushing across the cord plucks it, until the hands are taken off', () => {
    const { thread, turn, send, release } = ready();
    send('pointermove', 300, 180);
    expect(thread.asleep()).toBe(true);
    send('pointermove', 300, 230);
    expect(thread.asleep()).toBe(false);
    settleDown(thread, turn);
    release();
    send('pointermove', 300, 180);
    expect(thread.asleep()).toBe(true);
  });

  test('a pointer that leaves and comes back on the other side has not crossed the cord', () => {
    const { thread, send, release } = ready();
    send('pointermove', 300, 180);
    send('pointerleave', 300, 100);
    send('pointermove', 300, 230);
    expect(thread.asleep()).toBe(true);
    release();
  });

  test('taking the frayed end and pulling it away straightens the thread once', () => {
    const { send, turn, pulls, thread, handle, captured, release } = ready();
    send('pointerdown', 705, 205, handle);
    expect(captured).toHaveLength(1);
    send('pointermove', 715, 120, handle);
    turn(20);
    expect(thread.end().y).toBeLessThan(150);
    send('pointermove', 780, 120, handle);
    expect(pulls()).toBe(1);
    send('pointerup', 780, 120, handle);
    expect(pulls()).toBe(1);
    release();
  });

  test('letting go also pulls, a press elsewhere does not, and touch works too', () => {
    const { send, pulls, handle, release } = ready();
    send('pointerdown', 100, 100);
    send('pointerup', 100, 100);
    expect(pulls()).toBe(0);
    send('pointerdown', 700, 200, handle, 'touch');
    send('pointermove', 702, 210, handle, 'touch');
    send('pointerup', 702, 210, handle, 'touch');
    expect(pulls()).toBe(1);
    release();
  });
});
