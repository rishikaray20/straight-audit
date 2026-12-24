// The page GitHub shows for the job: what was new, what to look at, and where the pack is.
import { say } from '@straight-audit/core/copy';
import { groupsOf, journeyLines, timerLines } from '../outcome/lines.ts';
import type { Outcome } from '../outcome/outcome.ts';
import { inSummary } from './escape.ts';

const paragraph = (text: string) => `<p>${inSummary(text)}</p>`;
const list = (lines: readonly string[]) => `<ul>${lines.map((line) => `<li>${inSummary(line)}</li>`).join('')}</ul>`;

/**
 * One block of HTML without an empty line in it. Markdown is only read again after an empty line, and page text
 * holds none.
 */
export const summaryOf = (outcome: Outcome, notes: readonly string[]): string =>
  `${[
    `<h2>${inSummary(say('replay.title', { site: outcome.site }))}</h2>`,
    list(journeyLines(outcome)),
    ...groupsOf(outcome).flatMap(({ title, lines }) => [`<h3>${inSummary(title)}</h3>`, list(lines)]),
    ...timerLines(outcome).map(paragraph),
    paragraph(say('replay.seal', { seal: outcome.seal })),
    ...notes.map(paragraph),
    paragraph(say('app.footer')),
  ].join('\n')}\n`;

/** For a run that never opened the shop. */
export const problemIn = (problem: string): string => `${[say('action.setup'), problem].map(paragraph).join('\n')}\n`;
