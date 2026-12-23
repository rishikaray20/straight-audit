// Runs of text that a person reads as one line: "Only <b>2</b> left" is one sentence in three pieces.
import { clean } from './text.ts';
import type { Run } from './walk.ts';

export interface Line {
  readonly index: number;
  /** The nearest element around the text that is not part of the sentence. */
  readonly block: Element;
  readonly runs: readonly Run[];
  readonly text: string;
}

export const readLines = (runs: readonly Run[]): Line[] => {
  const groups: [Run, ...Run[]][] = [];
  for (const run of runs) {
    const open = groups.at(-1);
    if (open && open[0].block === run.block && !run.afterBreak) open.push(run);
    else groups.push([run]);
  }
  return groups.map((inLine, index) => ({
    index,
    block: inLine[0].block,
    runs: inLine,
    text: clean(inLine.length === 1 ? inLine[0].text : inLine.map(({ text }) => text).join(' ')),
  }));
};
