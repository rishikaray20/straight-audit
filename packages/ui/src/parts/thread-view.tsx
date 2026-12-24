import type { ComponentChildren } from 'preact';
import type { Axis } from '../thread/geometry.ts';
import { bindHands } from '../thread/hands.ts';
import type { RouteStep } from '../thread/route.ts';
import type { ThreadShape } from '../thread/state.ts';
import { createThread, type Thread, type ThreadFrame } from '../thread/thread.ts';
import { wantsLessMotion } from './motion.ts';
import { Slip, type SlipProps } from './slip.tsx';
import {
  type AcrossSpace,
  planAcross,
  planDown,
  poseAcross,
  poseDown,
  type SlipSpot,
  type ThreadPlan,
  type ViewSize,
} from './thread-plan.ts';
import './thread-view.css';

export interface ThreadStop {
  readonly id: string;
  readonly name: string;
  /** Paise at this step, or null while it has not been reached. */
  readonly total: number | null;
  readonly slips: readonly SlipProps[];
}
export interface ThreadViewProps {
  readonly stops: readonly ThreadStop[];
  readonly axis: Axis;
  readonly phase: 'tied' | 'pulled';
  /** Where things go when the thread runs across a box of this size. */
  readonly across: (size: ViewSize) => AcrossSpace;
  readonly onPull: () => void;
  /** Shows the handle on the frayed end. */
  readonly end: 'fixed' | 'can-be-pulled';
  /** Follows the last price: beside the end of the thread, or below it. */
  readonly children?: ComponentChildren;
}

interface Live {
  readonly thread: Thread;
  readonly axis: Axis;
  shape: ThreadShape;
  slips: ReadonlyMap<string, SlipSpot>;
  props: ThreadViewProps;
  inSight: boolean;
  letGo: () => void;
}
const lives = new WeakMap<HTMLElement, Live>();

const seenSteps = (stops: readonly ThreadStop[]): RouteStep[] =>
  stops.flatMap(({ total, slips }) =>
    total === null ? [] : [{ total, added: slips.map(({ id, amount }) => ({ id, amount })) }],
  );

const topWithin = (host: HTMLElement, element: HTMLElement) =>
  element.getBoundingClientRect().top - host.getBoundingClientRect().top;

const measureDown = (host: HTMLElement) => {
  const stops = [...host.querySelectorAll<HTMLElement>('.thread-stop')].map((stop) => {
    const name = stop.firstElementChild;
    const slip = [...stop.querySelectorAll<HTMLElement>('.thread-slip')].at(-1);
    const at = slip ?? (name instanceof HTMLElement ? name : stop);
    return topWithin(host, at) + (slip ? SLIP_TIE : at.offsetHeight / 2);
  });
  const slips = [...host.querySelectorAll<HTMLElement>('.thread-slip')].map(
    (slip) => [slip.dataset.for ?? '', topWithin(host, slip) + SLIP_TIE] as const,
  );
  return { height: host.clientHeight, stops, slips: new Map(slips) };
};
/** How far below its top edge a slip is tied when it lies beside the cord. */
const SLIP_TIE = 30;

const planFor = (host: HTMLElement, { axis, stops, across }: ThreadViewProps): ThreadPlan => {
  const size = { width: host.clientWidth, height: host.clientHeight };
  const steps = seenSteps(stops);
  return axis === 'across' ? planAcross(steps, size, across(size)) : planDown(steps, measureDown(host));
};

const findSlip = (host: HTMLElement, id: string) =>
  host.querySelector<HTMLElement>(`.thread-slip[data-for="${CSS.escape(id)}"]`);

/** Every element inside takes on such a property, so it is only written when it is new. */
const setProperty = ({ style }: HTMLElement, name: string, value: string) => {
  if (style.getPropertyValue(name) !== value) style.setProperty(name, value);
};

const placeSlips = (host: HTMLElement, frame: ThreadFrame, spots: Live['slips']) => {
  for (const place of frame.slips) {
    const slip = findSlip(host, place.id);
    const spot = spots.get(place.id);
    if (!slip || !spot) continue;
    const pose = spot.start === null ? poseDown(place, slip.offsetLeft) : poseAcross(place, spot.start, spot.hole);
    slip.style.transform = pose.transform;
    setProperty(slip, '--slip-tied', `${spot.hole.toFixed(1)}px`);
    if (spot.size > 0) setProperty(slip, '--slip-size', `${spot.size.toFixed(1)}px`);
    const string = slip.querySelector<HTMLElement>('.slip-string');
    if (string) {
      setProperty(string, '--string-length', `${pose.string.length.toFixed(0)}px`);
      setProperty(string, '--string-turn', `${pose.string.turn.toFixed(2)}rad`);
    }
    slip.toggleAttribute('data-gone', place.gone);
  }
};

const placeEnd = (host: HTMLElement, { end }: ThreadFrame) => {
  const handle = host.querySelector<HTMLElement>('.thread-handle');
  if (handle) handle.style.transform = `translate3d(${end.x}px,${end.y}px,0)`;
};

const placeStops = (host: HTMLElement, { stops }: ThreadPlan) => {
  const places = host.querySelectorAll<HTMLElement>('.thread-stop');
  stops.forEach(({ along, off }, index) => {
    places[index]?.style.setProperty('--stop-along', `${along.toFixed(1)}px`);
    places[index]?.style.setProperty('--stop-off', `${off.toFixed(1)}px`);
  });
};

/** The price rides at the height the cord will settle at, not at every tremble on the way. */
const placePrice = (host: HTMLElement, plan: ThreadPlan, phase: ThreadViewProps['phase']) => {
  const last = phase === 'pulled' ? plan.shape.base : (plan.route.stops.at(-1)?.off ?? plan.shape.base);
  host.style.setProperty('--thread-end', `${last.toFixed(1)}px`);
};

const start = (host: HTMLElement, canvas: HTMLCanvasElement, plan: ThreadPlan, props: ThreadViewProps): Live => {
  const thread = createThread(canvas, {
    shape: plan.shape,
    motion: wantsLessMotion() ? 'still' : 'run-in',
    onFrame: (frame) => {
      placeSlips(host, frame, lives.get(host)?.slips ?? plan.slips);
      placeEnd(host, frame);
    },
  });
  const handle = host.querySelector<HTMLElement>('.thread-handle') ?? host;
  const ground = host.closest<HTMLElement>('[data-thread-ground]') ?? host;
  const letGo = bindHands(thread, {
    axis: props.axis,
    canvas,
    ground,
    handle,
    onPull: () => lives.get(host)?.props.onPull(),
  });
  return { thread, axis: props.axis, shape: plan.shape, slips: plan.slips, props, inSight: true, letGo };
};

const sameShape = (left: ThreadShape, right: ThreadShape) => JSON.stringify(left) === JSON.stringify(right);

const update = (host: HTMLElement, props: ThreadViewProps) => {
  const canvas = host.querySelector('canvas');
  if (!canvas || host.clientWidth === 0) return;
  const plan = planFor(host, props);
  const old = lives.get(host);
  const restart = old && (old.axis !== props.axis || (old.props.phase === 'pulled' && props.phase === 'tied'));
  if (restart) end(host);
  const live = restart || !old ? start(host, canvas, plan, props) : old;
  const moved = !sameShape(live.shape, plan.shape);
  Object.assign(live, { shape: plan.shape, slips: plan.slips, props, inSight: old?.inSight ?? true });
  lives.set(host, live);
  if (moved) live.thread.lay(plan.shape, plan.route);
  else live.thread.follow(plan.route);
  if (props.phase === 'pulled') live.thread.pull();
  if (!live.inSight) live.thread.rest();
  placePrice(host, plan, props.phase);
  placeStops(host, plan);
};

const end = (host: HTMLElement) => {
  const live = lives.get(host);
  live?.letGo();
  live?.thread.stop();
  lives.delete(host);
};

const attach = (host: HTMLElement | null) => {
  if (!host) return;
  const sizes = new ResizeObserver(() => {
    const live = lives.get(host);
    if (live) update(host, live.props);
  });
  sizes.observe(host);
  const sight = new IntersectionObserver((entries) => {
    const live = lives.get(host);
    if (!live) return;
    live.inSight = entries.at(-1)?.isIntersecting ?? true;
    if (!live.inSight) live.thread.rest();
  });
  sight.observe(host);
  return () => {
    sizes.disconnect();
    sight.disconnect();
    end(host);
  };
};

const drawAfter = (props: ThreadViewProps) => (last: HTMLElement | null) => {
  if (last?.parentElement) update(last.parentElement, props);
};

/** The journey as a cord: it climbs with the price, ties a knot at each hidden addition and holds a slip
 *  for it. The drawing is left out for people who hear the page. They get the slips and the table. */
export const ThreadView = (props: ThreadViewProps) => (
  <div class="thread" data-axis={props.axis} data-phase={props.phase} data-end={props.end} ref={attach}>
    <canvas class="thread-canvas" />
    {props.stops.map(({ id, name, total, slips }) => (
      <div key={id} class="thread-stop" data-seen={total === null ? undefined : ''}>
        <span class="thread-name" aria-hidden="true">
          {name}
        </span>
        {slips.map((slip) => (
          <div key={slip.id} class="thread-slip" data-for={slip.id}>
            <Slip {...slip} />
          </div>
        ))}
      </div>
    ))}
    <div class="thread-price">{props.children}</div>
    <span class="thread-handle" aria-hidden="true" />
    {/* Runs after everything above has been drawn, each time it is drawn. */}
    <span hidden ref={drawAfter(props)} />
  </div>
);
