// How long the page was busy with the extension's code, from the browser's own record of its main thread.

interface TraceEvent {
  readonly name: string;
  readonly ph: string;
  readonly pid: number;
  readonly tid: number;
  readonly ts: number;
  readonly dur?: number;
  /** Time the thread really ran. The rest of `dur` it waited, for instance for another program. */
  readonly tdur?: number;
  readonly args?: { readonly data?: { readonly url?: string } };
}

const isIn = (inner: TraceEvent, outer: TraceEvent) =>
  inner.pid === outer.pid &&
  inner.tid === outer.tid &&
  inner.ts >= outer.ts &&
  inner.ts + (inner.dur ?? 0) <= outer.ts + (outer.dur ?? 0);

/** Milliseconds the processor worked, and milliseconds that passed. */
export interface Time {
  readonly worked: number;
  readonly passed: number;
}
const timeOf = (events: readonly TraceEvent[]): Time => ({
  worked: events.reduce((sum, { tdur = 0 }) => sum + tdur, 0) / 1000,
  passed: events.reduce((sum, { dur = 0 }) => sum + dur, 0) / 1000,
});

export interface Busy {
  /** The extension's own code in one task. */
  readonly own: Time;
  /** That whole task, with whatever the page did in it. */
  readonly task: Time;
  /** What the extension did in it, such as reading its script or answering a timer. */
  readonly did: string;
}

/** Every task of a page's main thread in which one of these scripts ran, the longest first. */
export const busyWith = (trace: Buffer, scripts: readonly string[]): Busy[] => {
  const { traceEvents }: { traceEvents: TraceEvent[] } = JSON.parse(trace.toString('utf8'));
  const complete = traceEvents.filter(({ ph, dur }) => ph === 'X' && dur !== undefined);
  const ours = complete.filter(({ args }) => scripts.includes(args?.data?.url ?? ''));
  const tasks = complete.filter(({ name }) => name === 'RunTask' || name === 'ThreadControllerImpl::RunTask');
  return tasks
    .flatMap((task): Busy[] => {
      const inside = ours.filter((one) => isIn(one, task));
      const outermost = inside.filter((one) => !inside.some((other) => other !== one && isIn(one, other)));
      const did = [...new Set(outermost.map(({ name }) => name))].join(' and ');
      return outermost.length > 0 ? [{ own: timeOf(outermost), task: timeOf([task]), did }] : [];
    })
    .toSorted((left, right) => right.own.worked - left.own.worked);
};
