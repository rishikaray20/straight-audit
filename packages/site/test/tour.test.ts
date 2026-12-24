import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { followScroll, progressOf, pullInSight } from '../src/journey/tour.ts';

test('progress is the share of a pinned section that has been scrolled through', () => {
  expect(progressOf(0, 3000, 800)).toBe(0);
  expect(progressOf(-1100, 3000, 800)).toBe(0.5);
  expect(progressOf(-9000, 3000, 800)).toBe(1);
  expect(progressOf(-50, 800, 800)).toBe(0);
});

/** The few parts of a window the tour reads, moved by hand. */
const stage = ({ pinned, height = 3200 }: { pinned: string; height?: number }) => {
  const listeners: Record<string, () => void> = {};
  const makePart = (offset: number, size: number) =>
    Object.assign(new EventTarget(), {
      dataset: {} as Record<string, string>,
      getBoundingClientRect: () => ({ top: offset - at.scrollY, height: size }),
    });
  const at = { scrollY: 0 };
  const [tour, thread, apart] = [makePart(0, height), makePart(0, 768), makePart(pinned === '1' ? 0 : 2000, 768)];
  const scrolled: number[] = [];
  vi.stubGlobal('innerHeight', 768);
  vi.stubGlobal('scrollY', 0);
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => pinned }));
  vi.stubGlobal('addEventListener', (name: string, listener: () => void) => {
    listeners[name] = listener;
  });
  vi.stubGlobal('window', { scrollTo: ({ top }: { top: number }) => scrolled.push(top) });
  const onLeave = vi.fn();
  followScroll({
    tour: tour as unknown as HTMLElement,
    thread: thread as unknown as HTMLElement,
    apart: apart as unknown as HTMLElement,
    onLeave,
  });
  const scrollTo = (top: number) => {
    at.scrollY = top;
    vi.stubGlobal('scrollY', top);
    listeners.scroll?.();
  };
  return { tour, thread, apart, onLeave, scrolled, scrollTo };
};

describe('following the scroll', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('finishes the journey for someone who scrolls on, and says which scene is in view', () => {
    const { tour, onLeave, scrollTo } = stage({ pinned: '1' });
    expect(tour.dataset.scene).toBe('thread');
    expect(onLeave).not.toHaveBeenCalled();
    scrollTo(300);
    expect(onLeave).toHaveBeenCalled();
    expect(tour.dataset.scene).toBe('thread');
    scrollTo(2000);
    expect(tour.dataset.scene).toBe('apart');
  });

  test('brings a scene into view when the keyboard reaches it, and leaves it alone when it is there', () => {
    const { apart, thread, scrolled, scrollTo } = stage({ pinned: '1' });
    apart.dispatchEvent(new Event('focusin'));
    expect(scrolled[0]).toBeCloseTo((3200 - 768) * 0.88);
    scrollTo(2300);
    apart.dispatchEvent(new Event('focusin'));
    expect(scrolled).toHaveLength(1);
    thread.dispatchEvent(new Event('focusin'));
    expect(scrolled[1]).toBeCloseTo(0);
  });

  test('without a pinned stage the page is ordinary, and nothing is moved', () => {
    const { apart, thread, scrolled, onLeave, scrollTo } = stage({ pinned: '' });
    apart.dispatchEvent(new Event('focusin'));
    thread.dispatchEvent(new Event('focusin'));
    expect(scrolled).toEqual([]);
    scrollTo(200);
    expect(onLeave).not.toHaveBeenCalled();
    scrollTo(1800);
    expect(onLeave).toHaveBeenCalled();
  });
});

describe('pulling', () => {
  let see: (height: number) => void;
  const disconnect = vi.fn();
  const thread = { scrollIntoView: vi.fn() };
  beforeEach(() => {
    disconnect.mockClear();
    thread.scrollIntoView.mockClear();
    vi.stubGlobal('innerHeight', 800);
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        disconnect = disconnect;
        constructor(notice: (entries: unknown[], own: unknown) => void) {
          see = (height) => notice([{ intersectionRect: { height } }], this);
        }
        observe() {}
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  test('happens at once when the thread can be seen', () => {
    const pull = vi.fn();
    pullInSight(thread as unknown as HTMLElement, pull);
    see(500);
    expect(pull).toHaveBeenCalledOnce();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(thread.scrollIntoView).not.toHaveBeenCalled();
  });

  test('brings the thread into view first when it is out of sight', () => {
    const pull = vi.fn();
    pullInSight(thread as unknown as HTMLElement, pull);
    see(40);
    expect(pull).not.toHaveBeenCalled();
    expect(thread.scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'instant' });
    see(500);
    expect(pull).toHaveBeenCalledOnce();
  });
});
