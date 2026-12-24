import { describe, expect, test } from 'vitest';
import { FULL, hasFibres, hasTwist, isSharp, judgeFrame, nameOf, recover, ticksDue } from '../../src/thread/index.ts';

const after = (...frames: number[]) => frames.reduce(judgeFrame, FULL);

describe('quality', () => {
  test('one slow frame changes nothing, two in a row drop one thing at a time', () => {
    expect(nameOf(after(45, 16, 45))).toBe('full');
    expect(nameOf(after(45, 45))).toBe('no-fibres');
    expect(nameOf(after(45, 45, 45, 45))).toBe('no-twist');
    expect(nameOf(after(...Array(40).fill(45)))).toBe('one-to-one');
  });

  test('each rest wins one step back, and never more than there is', () => {
    const tired = after(45, 45, 45, 45);
    expect(nameOf(recover(tired))).toBe('no-fibres');
    expect(recover(recover(recover(tired)))).toEqual(FULL);
  });

  test('fibres go first, then the twist, then the resolution', () => {
    const steps = [0, 1, 2, 3].map((step) => ({ step, slow: 0 }));
    expect(steps.map(hasFibres)).toEqual([true, false, false, false]);
    expect(steps.map(hasTwist)).toEqual([true, true, false, false]);
    expect(steps.map(isSharp)).toEqual([true, true, true, false]);
    expect(nameOf({ step: 9, slow: 0 })).toBe('one-to-one');
  });
});

describe('time', () => {
  test('keeps one pace on a fast screen and on a slow one', () => {
    const pace = (frameMs: number, frames: number) => {
      let owed = 0;
      let ticks = 0;
      for (let count = 0; count < frames; count++) {
        const step = ticksDue(owed, frameMs);
        owed = step.owed;
        ticks += step.due;
      }
      return ticks;
    };
    expect(pace(1000 / 60, 60)).toBe(60);
    expect(Math.abs(pace(1000 / 120, 120) - 60)).toBeLessThanOrEqual(1);
    expect(Math.abs(pace(1000 / 30, 30) - 60)).toBeLessThanOrEqual(1);
  });

  test('does not try to catch up after a long pause', () => {
    expect(ticksDue(0, 5000)).toEqual({ due: 3, owed: 0.5 });
  });
});
