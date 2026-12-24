// The questions the runner puts to a page. Each is sent as text and answered by the helper inside the page.
import type { LookInput, Prepared } from '../page/api.ts';
import type { Patience } from './settle.ts';

export const ASK = {
  view: () => (globalThis as unknown as Prepared).straightAuditRunner.view(),
  look: (input: LookInput) => (globalThis as unknown as Prepared).straightAuditRunner.look(input),
  still: ({ quietMs, longestMs }: Pick<Patience, 'quietMs' | 'longestMs'>) =>
    (globalThis as unknown as Prepared).straightAuditRunner.still(quietMs, longestMs),
  nextChange: (longest: number) => (globalThis as unknown as Prepared).straightAuditRunner.nextChange(longest),
  standingOf: (ids: readonly string[]) => (globalThis as unknown as Prepared).straightAuditRunner.standingOf(ids),
  areas: (typed: readonly string[]) => (globalThis as unknown as Prepared).straightAudit.privateAreas(typed),
};
