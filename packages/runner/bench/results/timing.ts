// Work compared with a floor: the least that has to be done to the same data. Both are timed in turn, so that a
// busy machine slows both.
export interface Spread {
  readonly median: number;
  readonly min: number;
  readonly max: number;
}
export interface Compared {
  readonly floor: Spread;
  readonly work: Spread;
  /** The median of the work divided by the median of the floor. */
  readonly ratio: number;
}

const round = (value: number) => Math.round(value * 100) / 100;
export const spreadOf = (values: readonly number[]): Spread => {
  const sorted = values.toSorted((left, right) => left - right);
  const at = (index: number) => round(sorted[index] ?? 0);
  return { median: at(Math.floor(sorted.length / 2)), min: at(0), max: at(sorted.length - 1) };
};

type Job = () => unknown;
const timed = async (job: Job): Promise<number> => {
  const start = performance.now();
  await job();
  return performance.now() - start;
};

export const WARM_UPS = 5;

export const compare = async (jobs: { readonly floor: Job; readonly work: Job }, runs: number): Promise<Compared> => {
  const floor: number[] = [];
  const work: number[] = [];
  for (let run = -WARM_UPS; run < runs; run += 1) {
    const [least, all] = [await timed(jobs.floor), await timed(jobs.work)];
    if (run < 0) continue;
    floor.push(least);
    work.push(all);
  }
  const [low, high] = [spreadOf(floor), spreadOf(work)];
  return { floor: low, work: high, ratio: round(high.median / low.median) };
};
