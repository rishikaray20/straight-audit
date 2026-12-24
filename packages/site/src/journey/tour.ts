// The tour is driven by the browser's own scroll timelines. This only notices where the reader is: to
// finish the journey for someone who scrolls on without shopping, and to bring a scene into view when
// the keyboard reaches something inside it. It never changes how scrolling feels.

export interface TourParts {
  readonly tour: HTMLElement;
  readonly thread: HTMLElement;
  readonly apart: HTMLElement;
  /** Called once the first scene starts to leave. */
  readonly onLeave: () => void;
}

/** Shares of the tour at which the first scene leaves, and at which the page lies apart. */
const LEAVES_AT = 0.04;
const TURNS_AT = 0.4;
const APART_AT = 0.88;
/** Where nothing is pinned: how far up the window the next scene has to come. */
const NEXT_AT = 0.35;

/** How much of a pinned section has been scrolled through, from 0 to 1. */
export const progressOf = (top: number, height: number, windowHeight: number) => {
  const room = height - windowHeight;
  return room <= 0 ? 0 : Math.min(1, Math.max(0, -top / room));
};

const isPinned = (tour: HTMLElement) => getComputedStyle(tour).getPropertyValue('--pinned').trim() === '1';

export const followScroll = ({ tour, thread, apart, onLeave }: TourParts) => {
  const share = () => {
    const { top, height } = tour.getBoundingClientRect();
    return progressOf(top, height, innerHeight);
  };
  const scrollTo = (wanted: number) => {
    const { top, height } = tour.getBoundingClientRect();
    window.scrollTo({ top: scrollY + top + (height - innerHeight) * wanted, behavior: 'instant' });
  };
  const notice = () => {
    const now = isPinned(tour) ? share() : 0;
    const scene = now > TURNS_AT ? 'apart' : 'thread';
    if (tour.dataset.scene !== scene) tour.dataset.scene = scene;
    if (now > LEAVES_AT || apart.getBoundingClientRect().top < innerHeight * NEXT_AT) {
      if (scrollY > 0) onLeave();
    }
  };
  addEventListener('scroll', notice, { passive: true });
  apart.addEventListener('focusin', () => {
    if (isPinned(tour) && share() < 0.76) scrollTo(APART_AT);
  });
  thread.addEventListener('focusin', () => {
    if (isPinned(tour) && share() > LEAVES_AT) scrollTo(0);
  });
  notice();
};

const IN_SIGHT = 0.35;

/** Pulls at once when the thread can be seen. Otherwise it brings the thread into view first. */
export const pullInSight = (thread: HTMLElement, pull: () => void) => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const watcher = new IntersectionObserver(
    (entries, own) => {
      const visible = entries.some(({ intersectionRect }) => intersectionRect.height > innerHeight * IN_SIGHT);
      if (!visible) return thread.scrollIntoView({ block: 'start', behavior: calm ? 'instant' : 'smooth' });
      own.disconnect();
      pull();
    },
    { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8] },
  );
  watcher.observe(thread);
};
