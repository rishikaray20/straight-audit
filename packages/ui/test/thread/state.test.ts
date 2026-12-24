import { describe, expect, test } from 'vitest';
import { FIBRES_A_KNOT } from '../../src/thread/fibres.ts';
import {
  cordRun,
  endPoint,
  followRoute,
  freshThread,
  holdAt,
  leanTo,
  planRoute,
  pluckAt,
  pullStraight,
  STILL_BELOW,
  settled,
  skipRunIn,
  type ThreadState,
  tick,
} from '../../src/thread/index.ts';

const shape = { axis: 'across', from: 0, to: 900, base: 300, weight: 9, floor: 500 } as const;
const space = { first: 100, last: 760, stops: 3, base: 300, towards: -1, reach: 110, knotRadius: 32 } as const;
const route = planRoute(
  [
    { total: 1299, added: [] },
    { total: 1398, added: [{ id: 'cover', amount: 99 }] },
    { total: 1427, added: [{ id: 'fee', amount: 29 }] },
  ],
  space,
);
const steady = () => 0.5;
const run = (state: ThreadState, ticks: number) => {
  let now = state;
  for (let count = 0; count < ticks; count++) now = tick(now, steady);
  return now;
};
const untilStill = (state: ThreadState, limit = 900) => {
  let now = tick(state, steady);
  let ticks = 1;
  while (now.motion > STILL_BELOW && ticks < limit) {
    now = tick(now, steady);
    ticks++;
  }
  return { state: now, ticks };
};

describe('thread', () => {
  test('runs in from the left over about 720 ms, and any input can end that', () => {
    const fresh = freshThread(shape, 0);
    expect(run(fresh, 20).run).toBeLessThan(1);
    expect(run(fresh, 44).run).toBe(1);
    const skipped = skipRunIn(fresh);
    expect(skipped.run).toBe(1);
    expect(skipRunIn(skipped)).toBe(skipped);
  });

  test('ties its knots, climbs to the last price and goes to sleep', () => {
    const { state, ticks } = untilStill(followRoute(freshThread(shape, 1), route));
    expect(ticks).toBeLessThan(900);
    expect(state.knots.map(({ radius }) => Math.round(radius))).toEqual([32, 32]);
    expect(endPoint(state).y).toBeCloseTo(route.stops[2]?.off ?? 0, 0);
  });

  test('keeps knots that are already tied when the journey goes on', () => {
    const first = planRoute(
      [
        { total: 100, added: [] },
        { total: 110, added: [{ id: 'a', amount: 10 }] },
      ],
      space,
    );
    const tied = run(followRoute(freshThread(shape, 1), first), 60);
    const more = followRoute(tied, {
      ...first,
      knots: [...first.knots, { id: 'b', along: 700, off: 250, radius: 30 }],
    });
    expect(more.knots[0]?.radius).toBeGreaterThan(30);
    expect(more.knots[1]?.radius).toBe(0);
  });

  test('pulling slips every knot, puffs fibres from each, drops the slips and ends straight at the first price', () => {
    const tied = settled(followRoute(freshThread(shape, 1), route));
    let now = pullStraight(tied);
    let most = 0;
    let ticks = 0;
    do {
      now = tick(now, steady);
      most = Math.max(most, now.fibres.length);
      ticks++;
    } while (now.motion > STILL_BELOW && ticks < 900);
    expect(most).toBeGreaterThan(FIBRES_A_KNOT);
    expect(ticks).toBeLessThan(400);
    expect(now.fibres).toEqual([]);
    expect(now.knots.every(({ radius, loose, slip }) => radius === 0 && loose && slip.fall === shape.floor)).toBe(true);
    for (const { y } of cordRun(now, 0, 900)) expect(Math.abs(y - shape.base)).toBeLessThan(0.6);
  });

  test('the knot nearest the frayed end goes first', () => {
    const now = run(pullStraight(settled(followRoute(freshThread(shape, 1), route))), 3);
    expect(now.knots[1]?.radius).toBeLessThan(now.knots[0]?.radius ?? 0);
  });

  test('after the pull nothing can tie, hold or pull it again', () => {
    const pulled = pullStraight(freshThread(shape, 1));
    expect(pullStraight(pulled)).toBe(pulled);
    expect(followRoute(pulled, route)).toBe(pulled);
    expect(holdAt(pulled, 40)).toBe(pulled);
  });

  test('a hand moves the frayed end, and a pointer nearby bends it', () => {
    const held = run(holdAt(freshThread(shape, 1), 180), 30);
    expect(endPoint(held).y).toBeLessThan(200);
    expect(holdAt(held, 180)).toBe(held);
    const leaning = leanTo(freshThread(shape, 1), 10);
    expect(run(leaning, 40).lean).toBeCloseTo(10, 1);
    expect(leanTo(leaning, 10.1)).toBe(leaning);
  });

  test('a pluck wakes it', () => {
    const { state } = untilStill(freshThread(shape, 1));
    expect(tick(pluckAt(state, 450, 9), steady).motion).toBeGreaterThan(1);
  });

  test('settling jumps to the end state of either kind', () => {
    const tied = settled(followRoute(freshThread(shape, 0), route));
    expect(tied.run).toBe(1);
    expect(tied.motion).toBe(0);
    expect(tied.knots[0]?.radius).toBe(32);
    const straight = settled(pullStraight(tied));
    expect(straight.knots.every(({ slip }) => slip.fall === shape.floor)).toBe(true);
  });
});
