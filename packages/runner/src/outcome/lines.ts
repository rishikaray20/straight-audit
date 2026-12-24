// The outcome of a replay in plain words, a line at a time. A line that starts a group has no indent.
import { type CopyKey, isCopyKey, say } from '@straight-audit/core/copy';
import type { Outcome, StopTold, Told } from './outcome.ts';

export interface Group {
  readonly title: string;
  readonly lines: readonly string[];
}

const patternOf = ({ pattern }: Pick<Told, 'pattern'>) => say(`pattern.${pattern}`);

const saysOf = (told: Told): string => `${patternOf(told)}: ${told.says} ${told.origin}`;

export const sayStop = ({ step, name, reason, what }: StopTold): string => {
  const at = name === '' ? say('replay.step', { step }) : say('replay.step.named', { step, name });
  return say(`replay.stopped.${reason}`, { step: at, what });
};

const journeyLines = ({ journeys, stops }: Outcome): string[] =>
  journeys.flatMap(({ purpose, steps, played, byHand }) => [
    say('replay.journey', { journey: say(`report.sheet.journey.${purpose}`), done: played, steps }),
    ...stops.filter((stop) => stop.purpose === purpose).map(sayStop),
    ...byHand.map(({ stage, day }) => say('replay.byHand', { stage: say(`stage.${stage}`), day })),
  ]);

const missingOf = ({ pattern, missing }: Outcome['sections'][number]): string => {
  const reasons = missing.map((requirement): CopyKey => `missing.${requirement}`).filter(isCopyKey);
  return [`${patternOf({ pattern })}:`, ...reasons.map((key) => say(key))].join(' ');
};

const sectionsWith = ({ sections }: Outcome, wanted: string) => sections.filter(({ verdict }) => verdict === wanted);

export const timerLines = ({ timers }: Outcome): string[] => {
  if (timers.tried === 0) return [];
  const earlier = timers.earlier > 0 ? [say('replay.timers.earlier', { count: timers.earlier })] : [];
  return [say('replay.timers'), say('replay.timers.server'), ...earlier];
};

const orNone = (lines: readonly string[]): readonly string[] => (lines.length > 0 ? lines : [say('replay.none')]);

export const groupsOf = (outcome: Outcome): Group[] => {
  const { fresh, known, look, changes } = outcome;
  const loose = sectionsWith(outcome, 'loose-end').map(missingOf);
  const straight = sectionsWith(outcome, 'straight').map(patternOf);
  const groups: Group[] = [
    { title: say(changes ? 'replay.new' : 'replay.new.first'), lines: orNone(fresh.map(saysOf)) },
    { title: say('replay.known'), lines: known.map(saysOf) },
    { title: say('replay.look'), lines: look.map(saysOf) },
    { title: say('replay.changes'), lines: (changes ?? []).map((change) => `${patternOf(change)}: ${change.says}`) },
    { title: say('replay.loose'), lines: loose },
    { title: say('replay.straight'), lines: straight },
  ];
  return groups.filter(({ lines }) => lines.length > 0);
};

export const linesOf = (outcome: Outcome, file: string): string[] => [
  say('replay.title', { site: outcome.site }),
  ...journeyLines(outcome),
  ...groupsOf(outcome).flatMap(({ title, lines }) => ['', title, ...lines.map((line) => `  ${line}`)]),
  '',
  ...timerLines(outcome),
  say('replay.saved', { file }),
  say('replay.seal', { seal: outcome.seal }),
];
export { journeyLines };
